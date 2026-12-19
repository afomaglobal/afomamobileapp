import type { AppliedCoupon } from '../../services/types/coupon';

export interface BellNotificationProduct {
  id?: string;
  name?: string;
  sku?: string;
  image?: string;
  offerDetails?: string;
  selectedVariation?: Record<string, string>;
}

export interface BellNotificationCoupon extends AppliedCoupon {
  _id?: string;
  couponCode?: string;
  discountAmount?: number;
  couponType?: 'percentage' | 'fixed' | string;
  expirationDate?: string;
}

export interface BellNotification {
  _id: string;
  userId?: string;
  /** Sellers: 'wishlist_saved' | 'cart_waiting'. Buyers: 'seller_offer' | 'new_products'. Missing on older ones. */
  type?: string;
  product?: BellNotificationProduct;
  couponId?: BellNotificationCoupon | string;
  isRead?: boolean;
  /** For "new_products": a followed shop added listings. */
  productIds?: string[];
  /** Page on the website, e.g. /shop/ada. */
  link?: string;
  createdAt?: string;
  updatedAt?: string;
}
