import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { usePricing } from '../../../app/providers/PricingProvider';
import { saveGuestCart } from '../../../services/storage/cartStorage';
import type { CartMap } from '../../../services/types/cart';
import type { AuthUser } from '../../auth/types';
import { useGuestCheckoutIdentity } from '../../checkout/hooks/useGuestCheckoutIdentity';
import { useAuthenticatedShippingAddress } from '../../checkout/hooks/useAuthenticatedShippingAddress';
import { useCheckoutShippingRates } from '../../checkout/hooks/useCheckoutShippingRates';
import {
  emptyShippingAddress,
  type ShippingAddress,
} from '../../checkout/types/shippingAddress';
import {
  mapSavedUserAddressToShippingAddress,
  mergeShippingAddress,
} from '../../checkout/utils/mapUserProfileToShippingAddress';
import { cartHasShippableItems } from '../../checkout/utils/buildCheckoutOrderPayload';
import {
  validateCheckoutContactAddress,
  validateShippingAddress,
} from '../../checkout/utils/validateShippingAddress';
import { saveSelectedDeliveryAddress } from '../../../services/storage/selectedDeliveryAddressStorage';
import type { SavedUserAddress } from '../../../services/api/usersApi';
import {
  applyShippingSelectionsToCart,
  getCartShippingTotal,
} from '../utils/applyShippingToCart';
import {
  computePersistedShippingTotals,
  isCartShippingPending,
} from '../utils/resolveCartShipping';
import {
  guestProfileToShippingAddress,
  resolveCartShippingContext,
} from '../utils/cartShippingIdentity';
import { persistCart } from '../utils/cartUtils';
import { shippingRatesAreFresh } from '../../checkout/utils/shippingRatesCache';
import { buildShippingRatesRequestKey } from '../../checkout/utils/shippingRatesRequestKey';

interface UseCartShippingParams {
  cart: CartMap;
  /** Items selected for checkout — shipping rates are calculated for this subset only. */
  checkoutCart?: CartMap;
  user: AuthUser | null;
  authUserId?: string;
  replaceCart: (cart: CartMap, options?: { bumpMutation?: boolean }) => void;
  setShippingTotals: (total: number, fetched: number) => void;
  getCartLineKeys: () => string;
  getLatestCart: () => CartMap;
}

/** Line keys + quantities — a shipping result is only valid for this exact composition. */
function cartCompositionSignature(cart: CartMap): string {
  return Object.entries(cart)
    .map(([itemId, line]) => `${itemId}:${line.orderQuantiy ?? 1}`)
    .sort()
    .join('|');
}

export function useCartShipping({
  cart,
  checkoutCart,
  user,
  authUserId,
  replaceCart,
  setShippingTotals,
  getLatestCart,
}: UseCartShippingParams) {
  const ratesCart = checkoutCart ?? cart;
  const { userInfo } = usePricing();
  const guestCheckout = useGuestCheckoutIdentity(user);
  const authShipping = useAuthenticatedShippingAddress(user, authUserId);
  const [guestShippingAddress, setGuestShippingAddress] = useState<ShippingAddress>(emptyShippingAddress());
  const shippingAddress = authUserId ? authShipping.shippingAddress : guestShippingAddress;
  const setShippingAddress = authUserId ? authShipping.setShippingAddress : setGuestShippingAddress;
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [deliveryAddressSheetVisible, setDeliveryAddressSheetVisible] = useState(false);
  const [shippingOptionsSheetVisible, setShippingOptionsSheetVisible] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const lastAppliedSignature = useRef('');
  const cartCompositionKey = useMemo(
    () =>
      Object.entries(cart)
        .map(([itemId, line]) => `${itemId}:${line.orderQuantiy ?? 1}`)
        .sort()
        .join('|'),
    [cart],
  );
  const checkoutCompositionKey = useMemo(
    () =>
      Object.entries(ratesCart)
        .map(([itemId, line]) => `${itemId}:${line.orderQuantiy ?? 1}`)
        .sort()
        .join('|'),
    [ratesCart],
  );

  useEffect(() => {
    if (authUserId) {
      return;
    }

    if (guestCheckout.guestProfile) {
      setGuestShippingAddress(guestProfileToShippingAddress(guestCheckout.guestProfile));
    }
  }, [authUserId, guestCheckout.guestProfile]);

  const requiresPhysicalShipping = useMemo(
    () => cartHasShippableItems(ratesCart),
    [ratesCart],
  );

  const shippingContext = useMemo(() => {
    const context = resolveCartShippingContext({
      user,
      authUserId,
      guestProfile: guestCheckout.guestProfile,
      shippingAddress,
      checkoutCart: ratesCart,
    });

    if (authUserId && authShipping.isLoading) {
      return {
        ...context,
        canFetchRates: false,
        needsDeliveryDetails: false,
      };
    }

    return context;
  }, [authShipping.isLoading, authUserId, guestCheckout.guestProfile, ratesCart, shippingAddress, user]);

  useEffect(() => {
    if (__DEV__ && authUserId && !authShipping.isLoading && shippingContext.needsDeliveryDetails) {
      const { errors } = validateShippingAddress(shippingAddress);
      console.log(
        '[AFOMA cart] delivery address treated as incomplete. Missing:',
        Object.keys(errors).join(', ') || '(nothing; check the shipping rates request)',
      );
    }
  }, [authShipping.isLoading, authUserId, shippingAddress, shippingContext.needsDeliveryDetails]);

  const {
    groups,
    selectedOptionBySeller,
    selectedOptions,
    selectedShippingCost,
    hasMultipleSellers,
    selectOption,
    isLoading,
    isRefreshingRates,
    error,
    loadedGroupsRequestKey,
    retry,
  } = useCheckoutShippingRates(
    ratesCart,
    shippingAddress,
    shippingContext.identity,
    shippingContext.canFetchRates,
    userInfo.country,
    userInfo.currencyRate ?? 1,
    userInfo.currency ?? 'CAD',
  );

  // The cart stays open behind other screens: back on it with prices older than 30 minutes, get new ones.
  const refreshOldRates = useRef(() => {});
  refreshOldRates.current = () => {
    if (!isLoading && groups.length > 0 && !shippingRatesAreFresh(groups)) {
      void retry();
    }
  };
  useFocusEffect(useCallback(() => refreshOldRates.current(), []));

  const persistCartShipping = useCallback(
    async (nextCart: CartMap, displayShippingTotal: number) => {
      // Compare quantities too, not just line keys: a +/- tap while this was in flight used to
      // let stale shipping totals overwrite the freshly reset ones.
      const scheduledComposition = cartCompositionSignature(nextCart);
      const isStillCurrent = () =>
        cartCompositionSignature(getLatestCart()) === scheduledComposition;

      const currencyRate = userInfo.currencyRate ?? 1;
      const { totalShippingRate, fetchedShippingRate } = computePersistedShippingTotals(
        displayShippingTotal,
        currencyRate,
      );

      if (!isStillCurrent()) {
        return;
      }

      const liveCart = getLatestCart();

      if (authUserId) {
        await persistCart(authUserId, liveCart, {
          totalShippingRate,
          fetchedShippingRate,
        });
      } else {
        await saveGuestCart(liveCart);
      }

      if (!isStillCurrent()) {
        return;
      }

      setShippingTotals(totalShippingRate, fetchedShippingRate);
    },
    [authUserId, getLatestCart, setShippingTotals, userInfo.currencyRate],
  );

  const shippingRatesRequestKey = useMemo(
    () =>
      buildShippingRatesRequestKey(
        ratesCart,
        shippingAddress,
        shippingContext.identity,
        shippingContext.canFetchRates,
        userInfo.country,
        userInfo.currency,
      ),
    [
      ratesCart,
      shippingAddress,
      shippingContext.canFetchRates,
      shippingContext.identity,
      userInfo.country,
      userInfo.currency,
    ],
  );

  const shippingRatesSynced =
    shippingRatesRequestKey !== 'disabled' &&
    loadedGroupsRequestKey === shippingRatesRequestKey;

  useEffect(() => {
    if (Object.keys(ratesCart).length === 0) {
      return;
    }

    if (
      !shippingContext.canFetchRates ||
      selectedOptions.length === 0 ||
      (isLoading && groups.length === 0) ||
      isCartShippingPending(ratesCart, selectedOptions, groups)
    ) {
      return;
    }

    if (!shippingRatesSynced) {
      return;
    }

    const signature = selectedOptions
      .map((option) => `${option.sellerId}:${option.id}:${option.rate}:${option.option?.quoteToken ?? ''}`)
      .join('|');
    if (signature === lastAppliedSignature.current) {
      return;
    }

    try {
      const nextCart = applyShippingSelectionsToCart(cart, selectedOptions, groups, ratesCart);
      if (nextCart === cart) {
        lastAppliedSignature.current = signature;
        return;
      }

      const shippingTotal = getCartShippingTotal(nextCart) || selectedShippingCost;

      lastAppliedSignature.current = signature;
      replaceCart(nextCart, { bumpMutation: true });
      void persistCartShipping(nextCart, shippingTotal);
    } catch {
      lastAppliedSignature.current = signature;
    }
  }, [
    cart,
    groups,
    isLoading,
    persistCartShipping,
    replaceCart,
    selectedOptions,
    selectedShippingCost,
    shippingContext.canFetchRates,
    shippingRatesSynced,
    ratesCart,
  ]);

  useEffect(() => {
    lastAppliedSignature.current = '';
  }, [
    cartCompositionKey,
    checkoutCompositionKey,
    shippingAddress.city,
    shippingAddress.country,
    shippingAddress.state,
    shippingAddress.streetAddress,
    shippingAddress.zip,
  ]);

  const selectSavedAddress = useCallback(
    async (savedAddress: SavedUserAddress) => {
      await saveSelectedDeliveryAddress(authUserId, savedAddress);
      const mapped = mapSavedUserAddressToShippingAddress(savedAddress);
      setShippingAddress((current) =>
        mergeShippingAddress(current, {
          ...mapped,
          email: mapped.email || user?.email?.trim() || current.email,
          phone:
            mapped.phone ||
            current.phone ||
            user?.phone?.trim() ||
            user?.moNumber?.trim() ||
            '',
        }),
      );
      lastAppliedSignature.current = '';
      setDeliveryAddressSheetVisible(false);

      if (authUserId) {
        void authShipping.reload();
      }
    },
    [authShipping.reload, authUserId, setShippingAddress, user?.email, user?.moNumber, user?.phone],
  );

  const openDeliveryDetails = useCallback(() => {
    if (user?.accessToken) {
      setAddressModalVisible(false);
      setDeliveryAddressSheetVisible(true);
      return;
    }

    setDeliveryAddressSheetVisible(false);
    setAddressModalVisible(true);
  }, [user?.accessToken]);

  const openShippingOptions = useCallback(() => {
    if (!shippingContext.canFetchRates || isLoading || groups.length === 0) {
      return;
    }

    setShippingOptionsSheetVisible(true);
  }, [groups.length, isLoading, shippingContext.canFetchRates]);

  const confirmShippingOptions = useCallback(
    (selections: Record<string, string>) => {
      Object.entries(selections).forEach(([sellerId, optionId]) => {
        selectOption(sellerId, optionId);
      });
      lastAppliedSignature.current = '';
      setShippingOptionsSheetVisible(false);
    },
    [selectOption],
  );

  const submitDeliveryDetails = useCallback(
    async (address: ShippingAddress) => {
      setIsSavingAddress(true);
      setAddressError(null);

      try {
        const validation = requiresPhysicalShipping
          ? validateShippingAddress(address)
          : validateCheckoutContactAddress(address);
        if (!validation.isValid) {
          throw new Error(
            requiresPhysicalShipping
              ? 'Complete all delivery fields before calculating shipping.'
              : 'Enter your name, email, and phone to continue.',
          );
        }

        setShippingAddress(address);

        if (!authUserId) {
          await guestCheckout.establishGuestCheckout(address);
        }

        setAddressModalVisible(false);
      } catch (err) {
        setAddressError(err instanceof Error ? err.message : 'Failed to save delivery details');
        throw err;
      } finally {
        setIsSavingAddress(false);
      }
    },
    [authUserId, guestCheckout, requiresPhysicalShipping],
  );

  /** The phone was just saved to the account: use it with the current address. */
  const applyPhone = useCallback(
    (phone: string) => setShippingAddress((current) => ({ ...current, phone })),
    [setShippingAddress],
  );

  const resolvedShippingCad = selectedShippingCost || getCartShippingTotal(ratesCart);

  const canProceedToCheckout =
    !authShipping.isLoading &&
    !shippingContext.needsDeliveryDetails &&
    !(isLoading && groups.length === 0) &&
    !error &&
    Object.keys(ratesCart).length > 0 &&
    (!requiresPhysicalShipping ||
      (shippingRatesSynced && !isCartShippingPending(ratesCart, selectedOptions, groups)));

  return {
    shippingAddress,
    shippingContext,
    groups,
    selectedOptionBySeller,
    selectedOptions,
    selectedShippingCost,
    hasMultipleSellers,
    selectOption,
    isLoading,
    isRefreshingRates,
    error,
    shippingRatesSynced,
    shippingRatesRequestKey,
    retry,
    addressModalVisible,
    setAddressModalVisible,
    deliveryAddressSheetVisible,
    setDeliveryAddressSheetVisible,
    shippingOptionsSheetVisible,
    setShippingOptionsSheetVisible,
    openDeliveryDetails,
    openShippingOptions,
    confirmShippingOptions,
    selectSavedAddress,
    submitDeliveryDetails,
    applyPhone,
    reloadAuthAddress: authShipping.reload,
    isSavingAddress,
    addressError,
    canProceedToCheckout,
    isLoadingAuthAddress: authShipping.isLoading,
    authAddressError: authShipping.error,
    pricingCountry: userInfo.country,
  };
}
