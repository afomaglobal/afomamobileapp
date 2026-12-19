import { addProductToCart } from '../../cart/utils/addProductToCart';
import { resolveCartForAdd } from '../../cart/utils/resolveCartForAdd';
import { isServiceProduct } from '../../services/utils/isServiceProduct';
import { getProductById } from '../../../services/api/productsApi';
import { saveAppliedCoupon } from '../../../services/storage/appliedCouponStorage';
import type { UserPricingInfo } from '../../../services/pricing/types';
import type { Product } from '../../../services/types/product';
import type { AppliedCoupon } from '../../../services/types/coupon';
import { applySingleProductPricing } from '../../products/utils/productDisplay';
import {
  buildSelectedVariationsForCart,
  type SelectedAttributes,
} from '../../products/utils/productVariations';
import type { BellNotification, BellNotificationCoupon } from '../types';

function resolveCoupon(notification: BellNotification): AppliedCoupon | null {
  const coupon = notification.couponId;
  if (!coupon || typeof coupon === 'string') {
    return null;
  }

  if (!coupon.couponCode?.trim()) {
    return null;
  }

  return {
    couponCode: coupon.couponCode,
    discountAmount: coupon.discountAmount,
    couponType: coupon.couponType,
    createdBy: coupon.createdBy,
  };
}

function resolveSelectedAttributes(notification: BellNotification): SelectedAttributes {
  const selected = notification.product?.selectedVariation;
  if (!selected || typeof selected !== 'object') {
    return {};
  }

  return Object.fromEntries(
    Object.entries(selected).filter(([, value]) => typeof value === 'string' && value.trim()),
  ) as SelectedAttributes;
}

/** Alerts for sellers about interested buyers; they lead to the seller's Offers screen. */
export function isSellerAlert(notification: BellNotification): boolean {
  return notification.type === 'wishlist_saved' || notification.type === 'cart_waiting';
}

/** Returns the product when it can't be added yet: options or a time are chosen on its own page. */
async function addOfferProduct(
  notification: BellNotification,
  userId: string | undefined,
  userInfo: UserPricingInfo,
): Promise<Product | null> {
  const productId = notification.product?.id;
  if (!productId) {
    throw new Error('This notification does not include a product.');
  }

  const cart = await resolveCartForAdd(userId);
  if (Object.values(cart).some((line) => line?.productData?._id === productId)) {
    return null;
  }

  const product = applySingleProductPricing(await getProductById(productId), userInfo);
  const selectedAttributes = resolveSelectedAttributes(notification);
  if (
    isServiceProduct(product) ||
    (product.productType === 'Customizable' && Object.keys(selectedAttributes).length === 0)
  ) {
    return product;
  }

  const selectedVariations =
    product.productType === 'Customizable'
      ? buildSelectedVariationsForCart(product.variations, selectedAttributes)
      : [];

  await addProductToCart(userId, product, userInfo, {
    quantity: 1,
    selectedVariations,
  });

  return null;
}

/** Adds the offered product and saves its coupon for the cart. See `addOfferProduct` for the result. */
export async function addNotificationOfferToCart(
  notification: BellNotification,
  userId: string | undefined,
  userInfo: UserPricingInfo,
): Promise<Product | null> {
  const toChoose = await addOfferProduct(notification, userId, userInfo);
  const coupon = resolveCoupon(notification);
  if (coupon && userId) {
    await saveAppliedCoupon(userId, coupon);
  }
  return toChoose;
}

export function getNotificationOfferLabel(notification: BellNotification): string {
  if (notification.product?.offerDetails?.trim()) {
    return notification.product.offerDetails.trim();
  }

  const coupon = notification.couponId;
  if (coupon && typeof coupon !== 'string' && coupon.couponCode) {
    const couponType = coupon.couponType === 'percentage' ? '%' : '';
    return `Flat ${coupon.discountAmount ?? ''}${couponType} - use code ${coupon.couponCode}`;
  }

  return 'Special offer available';
}

export function getNotificationTitle(notification: BellNotification): string {
  if (notification.product?.name?.trim()) {
    return notification.product.name.trim();
  }

  return 'Special Deal - Applicable on All Products';
}

export function isPopulatedCoupon(
  coupon: BellNotification['couponId'],
): coupon is BellNotificationCoupon {
  return Boolean(coupon && typeof coupon === 'object');
}
