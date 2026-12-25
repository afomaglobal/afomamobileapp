import type { NavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { AdminCommissionDetailParams, AdminCommissionManagementParams } from '../commission/types/adminCommission';
import type { AdminProductManagementParams } from '../product-management/types/adminProductManagement';
import type { AdminCommissionRateSettingType } from '../settings/types/adminSettings';
import type { AdminEditableSellerSectionId, AdminSellerListItem } from '../seller-management/types/adminSellerManagement';
import type {
  AdminUserFormMode,
  AdminUserListItem,
} from '../user-management/types/adminUserManagement';

export type AdminStackParamList = {
  AdminDashboard: undefined;
  AdminListingManagement: undefined;
  AdminProductManagement: AdminProductManagementParams | undefined;
  AdminProductDetail: {
    productId: string;
    productType?: string;
    initialProduct?: import('../product-management/types/adminProductManagement').AdminProductListItem;
  };
  AdminCreateListing: { sellerId?: string } | undefined;
  AdminProductType: import('../product-management/types/adminProductCreate').AdminProductCreateParams;
  AdminProductSubtype: import('../product-management/types/adminProductCreate').AdminProductSubtypeParams;
  AdminStandardProduct:
    | {
        productId?: string;
        sellerId?: string;
        initialProduct?: import('../product-management/types/adminProductManagement').AdminProductListItem;
      }
    | undefined;
  AdminDownloadableProduct:
    | {
        productId?: string;
        sellerId?: string;
        initialProduct?: import('../product-management/types/adminProductManagement').AdminProductListItem;
      }
    | undefined;
  AdminCustomizableProduct:
    | {
        productId?: string;
        sellerId?: string;
        initialProduct?: import('../product-management/types/adminProductManagement').AdminProductListItem;
      }
    | undefined;
  AdminServiceProduct: {
    productId?: string;
    sellerId?: string;
    initialProduct?: import('../product-management/types/adminProductManagement').AdminProductListItem;
  };
  AdminServiceTeamsSettings: { sellerId?: string } | undefined;
  AdminProductVariations: {
    productId: string;
    sellerId?: string;
    initialProductName?: string;
    initialImages?: Array<{ imageUrl?: string; altText?: string }>;
  };
  AdminProductAiListing: {
    productType: import('../product-management/types/adminProductAiPrefill').AdminProductAiListingType;
    sellerId?: string;
  };
  AdminOrderManagement:
    | ({ initialFilter?: import('../../orders/utils/orderList').OrderFilter } & import('../../orders/utils/orderScope').OrderScope)
    | undefined;
  AdminOrderDetail: {
    orderId: string;
    initialOrder?: import('../order-management/types/adminOrderManagement').AdminOrderListItem;
  };
  AdminSellerManagement:
    | { initialFilter?: import('../seller-management/types/adminSellerManagement').AdminSellerListFilter }
    | undefined;
  AdminSellerDetail: {
    sellerId: string;
    initialSeller?: AdminSellerListItem;
  };
  AdminSellerBasicInformation: {
    sellerId: string;
    initialSeller?: AdminSellerListItem;
  };
  AdminSellerBasicInformationEdit: {
    sellerId: string;
    initialSeller?: AdminSellerListItem;
  };
  AdminCreateSeller: undefined;
  AdminSellerSection: {
    sellerId: string;
    sectionId: AdminEditableSellerSectionId;
    initialSeller?: AdminSellerListItem;
  };
  AdminSellerSectionEdit: {
    sellerId: string;
    sectionId: AdminEditableSellerSectionId;
    initialSeller?: AdminSellerListItem;
  };
  AdminUserManagement: undefined;
  AdminUserDetail: {
    userId: string;
    initialUser?: AdminUserListItem;
  };
  AdminUserForm: {
    userId?: string;
    mode: AdminUserFormMode;
    initialUser?: AdminUserListItem;
  };
  AdminCommission: AdminCommissionManagementParams | undefined;
  AdminCommissionDetail: AdminCommissionDetailParams;
  AdminReleasePayouts: undefined;
  AdminSettingsHub: undefined;
  AdminSettingsCommissionRates: undefined;
  AdminSettingsCommissionRate: {
    rateType: AdminCommissionRateSettingType;
  };
  AdminSettingsFeaturedShops: undefined;
  AdminHomeHero: undefined;
  AdminHomeBanner: undefined;
  AdminHomeCollection: {
    type: import('../home-content/utils/homeMediaSpecs').HomeCollectionType;
  };
  AdminSettingsShippingConfig: undefined;
  AdminSettingsCsvExport: undefined;
  AdminSettingsSellerShippingList: undefined;
  AdminSettingsSellerShippingEdit: {
    sellerId: string;
    initialSeller?: AdminSellerListItem;
  };
  AdminGlobalAttributes: undefined;
  AdminCategories:
    | {
        vertical?: import('../categories/types/adminCategories').AdminCategoryVertical;
        /** The category that is open: the list shows what is inside it. */
        openId?: string;
        notice?: string;
      }
    | undefined;
  AdminCategoryForm: {
    mode: 'add' | 'edit';
    level: import('../categories/types/adminCategories').AdminCategoryLevel;
    vertical: import('../categories/types/adminCategories').AdminCategoryVertical;
    /** The category being edited. */
    record?: import('../categories/types/adminCategories').AdminCategoryRecord;
    /** Preselected parent when adding a subcategory. */
    parentId?: string;
    /** Preselected subcategory when adding a child category. */
    subCategoryId?: string;
  };
  AdminReviews: undefined;
  AdminReviewDetail: {
    reviewId: string;
    initialReview?: import('../reviews/types/adminReviews').AdminReviewListItem;
    listTab?: import('../reviews/types/adminReviews').AdminReviewListTabId;
  };
  AdminCoupons: { notice?: string } | undefined;
  AdminCouponDetail: {
    couponId: string;
    initialCoupon?: import('../coupons/types/adminCoupons').AdminCouponListItem;
  };
  AdminCouponForm: {
    couponId?: string;
    initialCoupon?: import('../coupons/types/adminCoupons').AdminCouponListItem;
  };
};

/** Shared admin stack navigation surface (accepts per-screen stack props). */
export type AdminNavigation = NavigationProp<AdminStackParamList>;
export type AdminStackNavigation = NativeStackNavigationProp<AdminStackParamList>;
