import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { applyCoupon } from '../../../services/api/couponsApi';
import { ApiError, getErrorMessage } from '../../../services/api/errors';
import type { CartMap } from '../../../services/types/cart';
import { normalizeCouponCode, validateCouponCode } from '../../../utils/couponCodeRules';
import { forgetLinkCoupon, loadAffiliate } from '../../affiliate/utils/affiliateLink';
import { calculateSubTotal, persistCart } from '../utils/cartUtils';
import { linkCouponAttempt } from '../utils/linkCoupon';
import { useAppliedCoupon } from './useAppliedCoupon';

export function useCartCoupon(
  userId: string | undefined,
  email: string | undefined,
  cart: CartMap,
  shippingRates: { totalShippingRate: number; fetchedShippingRate: number },
  onCartUpdated: (cart: CartMap) => void,
  /** Delivery prices are being saved in the cart: a coupon applied now could undo them. */
  isPricingDelivery: boolean,
) {
  const {
    appliedCoupon,
    isHydrated,
    persistAppliedCoupon,
    removeAppliedCoupon,
  } = useAppliedCoupon(userId);
  const [isApplying, setIsApplying] = useState(false);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || !appliedCoupon?.couponCode) {
      return;
    }

    setCouponMessage((current) => current ?? 'Promo code applied.');
  }, [appliedCoupon?.couponCode, isHydrated]);

  const applyPromoCode = useCallback(
    async (couponCode: string, fromLink = false) => {
      const trimmedCode = normalizeCouponCode(couponCode);
      const validationError = validateCouponCode(trimmedCode);

      if (validationError) {
        setCouponError(validationError);
        setCouponMessage(null);
        return;
      }

      if (!userId || !email) {
        return;
      }

      setIsApplying(true);
      setCouponError(null);
      setCouponMessage(null);

      try {
        const response = await applyCoupon({
          email,
          cart,
          couponCode: trimmedCode,
        });

        const updatedCart = response.updatedOrder?.clonedCart;
        const coupon = response.updatedOrder?.coupon;

        if (!updatedCart || !coupon) {
          throw new Error(response.message || 'Could not apply promo code.');
        }

        await persistCart(userId, updatedCart, shippingRates);
        onCartUpdated(updatedCart);
        await persistAppliedCoupon(coupon);
        setCouponMessage(response.message || 'Promo code applied.');
      } catch (err) {
        await persistAppliedCoupon(null);
        const refusal = err instanceof ApiError && err.statusCode === 400 ? err.data : undefined;
        if (!fromLink) {
          setCouponError(getErrorMessage(err, 'Failed to apply promo code'));
        } else if (refusal) {
          setCouponError(`${trimmedCode}: ${getErrorMessage(err)}`);
          // Below the coupon's minimum it may work after adding more; other refusals stay.
          if (refusal.code !== 'COUPON_MINIMUM') await forgetLinkCoupon(trimmedCode);
        }
      } finally {
        setIsApplying(false);
      }
    },
    [cart, email, onCartUpdated, persistAppliedCoupon, shippingRates, userId],
  );

  // The coupon in an affiliate's link is applied by itself, and tried again when the cart changes. Never over another one.
  const tried = useRef('');
  useFocusEffect(
    useCallback(() => {
      if (!isHydrated || appliedCoupon || isApplying || isPricingDelivery) return undefined;
      let current = true;
      void loadAffiliate().then((affiliate) => {
        const attempt = linkCouponAttempt(cart, affiliate?.coupon);
        if (!current || !attempt || !affiliate?.coupon) return;
        if (!userId || !email) {
          setCouponMessage(`${affiliate.coupon}: your discount is taken off at checkout.`);
        } else if (tried.current !== attempt) {
          tried.current = attempt;
          void applyPromoCode(affiliate.coupon, true);
        }
      });
      return () => {
        current = false;
      };
    }, [appliedCoupon, applyPromoCode, cart, email, isApplying, isHydrated, isPricingDelivery, userId]),
  );

  const clearCoupon = useCallback(async () => {
    await forgetLinkCoupon(appliedCoupon?.couponCode);
    await removeAppliedCoupon();
    setCouponMessage(null);
    setCouponError(null);
  }, [appliedCoupon?.couponCode, removeAppliedCoupon]);

  const discountAmount = appliedCoupon?.discountAmount ?? 0;
  const discountedSubTotal = Math.max(0, calculateSubTotal(cart) - discountAmount);

  return {
    appliedCoupon,
    discountAmount,
    discountedSubTotal,
    isApplying,
    couponMessage,
    couponError,
    applyPromoCode,
    clearCoupon,
  };
}
