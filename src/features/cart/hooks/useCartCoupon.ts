import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { applyCoupon } from '../../../services/api/couponsApi';
import { ApiError, getErrorMessage } from '../../../services/api/errors';
import type { CartMap } from '../../../services/types/cart';
import { normalizeCouponCode, validateCouponCode } from '../../../utils/couponCodeRules';
import { forgetLinkCoupon, loadLinkCoupons } from '../../affiliate/utils/affiliateLink';
import { nextLinkCoupon } from '../utils/linkCoupon';
import { useAppliedCoupon } from './useAppliedCoupon';

export function useCartCoupon(
  userId: string | undefined,
  email: string | undefined,
  cart: CartMap,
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

        // Not the server's copy of the items: its prices have the discount in them already.
        const coupon = response.updatedOrder?.coupon;

        if (!coupon) {
          throw new Error(response.message || 'Could not apply promo code.');
        }

        await persistAppliedCoupon(coupon);
        setCouponMessage(response.message || 'Promo code applied.');
      } catch (err) {
        await persistAppliedCoupon(null);
        const refusal = err instanceof ApiError && err.statusCode === 400 ? err.data : undefined;
        if (!fromLink) {
          setCouponError(getErrorMessage(err, 'Failed to apply promo code'));
        } else if (refusal) {
          setCouponError(`${trimmedCode}: ${getErrorMessage(err)}`);
          // With more in the cart it may work after all; other refusals stay.
          if (!['COUPON_MINIMUM', 'COUPON_NOT_APPLICABLE'].includes(String(refusal.code))) await forgetLinkCoupon(trimmedCode);
        }
      } finally {
        setIsApplying(false);
      }
    },
    [cart, email, persistAppliedCoupon, userId],
  );

  // The coupon in an affiliate's or seller's link is applied by itself, and tried again when the cart changes; when
  // one is refused, the next. Never over another one.
  const tried = useRef<string[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!isHydrated || appliedCoupon || isApplying || isPricingDelivery) return undefined;
      let current = true;
      void loadLinkCoupons(cart).then((coupons) => {
        if (!current || !coupons.length) return;
        if (!userId || !email) {
          setCouponMessage(`${coupons[0]}: your discount is taken off at checkout.`);
          return;
        }
        const { coupon, attempts } = nextLinkCoupon(cart, coupons, tried.current);
        tried.current = attempts;
        if (coupon) void applyPromoCode(coupon, true);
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

  return {
    appliedCoupon,
    isApplying,
    couponMessage,
    couponError,
    applyPromoCode,
    clearCoupon,
  };
}
