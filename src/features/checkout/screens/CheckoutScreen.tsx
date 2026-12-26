import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireCheckoutAccess } from '../hooks/useRequireCheckoutAccess';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { usePricing } from '../../../app/providers/PricingProvider';
import { colors } from '../../../design-system';
import { CartLineItemRow } from '../../cart/components/CartLineItemRow';
import { useCart } from '../../cart/hooks/useCart';
import { useClearCartOnSuccessfulCheckout } from '../../cart/hooks/useClearCartOnSuccessfulCheckout';
import { useAppliedCoupon } from '../../cart/hooks/useAppliedCoupon';
import { applyShippingSelectionsToCart } from '../../cart/utils/applyShippingToCart';
import { getCartSubtotalCad } from '../../cart/utils/cartPricing';
import { calculateCartTotals } from '../../cart/utils/cartTotals';
import { couponDiscountCad } from '../../cart/utils/couponDiscount';
import { resolveCartShippingCad } from '../../cart/utils/resolveCartShipping';
import {
  cartHasShippableItems,
  resolveWebParityShippingTotal,
} from '../utils/buildCheckoutOrderPayload';
import { CheckoutConfirmingOverlay } from '../components/CheckoutConfirmingOverlay';
import { ShippingAddressForm } from '../components/ShippingAddressForm';
import { ShippingOptionsSection } from '../components/ShippingOptionsSection';
import { useCheckoutShippingAddress } from '../hooks/useCheckoutShippingAddress';
import { useCheckoutShippingRates } from '../hooks/useCheckoutShippingRates';
import { useGuestCheckoutIdentity } from '../hooks/useGuestCheckoutIdentity';
import {
  formatPayPalCheckoutFailure,
  getPayPalCheckoutErrorMessage,
  usePayPalCheckout,
} from '../hooks/usePayPalCheckout';
import { validateShippingAddress } from '../utils/validateShippingAddress';
import { formatProductPrice } from '../../products/utils/productDisplay';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { navigateToCartTab, navigateToHomeTab } from '../../../app/navigation/shoppingNavigation';
import type { RootStackParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import { Text } from '../../../components/ui/nativeText';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'Checkout'>;

type CheckoutNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<ShoppingStackParamList, 'Checkout'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const CHECKOUT_RETURN_TO = authReturnTo.checkout();

export function CheckoutScreen(props: Props) {
  return <CheckoutScreenBody {...props} />;
}

function CheckoutScreenBody(_props: Props) {
  const navigation = useNavigation<CheckoutNavigationProp>();
  const rootNavigation = navigation;
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { user, isAuthenticated } = useAuth();
  const { isAuthorized } = useRequireCheckoutAccess(CHECKOUT_RETURN_TO);
  const authUserId = resolveBackendUserDocumentId(user);
  const { userInfo } = usePricing();
  const { cart, entries, isLoading, error, retry, totalShippingRate, fetchedShippingRate } = useCart();
  const { appliedCoupon } = useAppliedCoupon(authUserId);
  const discountCad = useMemo(() => couponDiscountCad(cart, appliedCoupon), [cart, appliedCoupon]);
  const { shippingAddress, addressErrors, updateField, applyAddress, validateAddress } =
    useCheckoutShippingAddress(user);
  const {
    resolveIdentityForAddress,
    establishGuestCheckout,
    isEstablishingGuest,
    guestError,
  } = useGuestCheckoutIdentity(user);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const canFetchRates = useMemo(
    () => validateShippingAddress(shippingAddress).isValid,
    [shippingAddress],
  );

  const checkoutIdentity = useMemo(
    () => resolveIdentityForAddress(shippingAddress),
    [resolveIdentityForAddress, shippingAddress],
  );

  const {
    groups: shippingGroups,
    selectedOptionBySeller,
    selectedOptions,
    hasMultipleSellers,
    selectOption,
    isLoading: isShippingLoading,
    error: shippingError,
    retry: retryShipping,
    canRetry: canRetryShipping,
  } = useCheckoutShippingRates(
    cart,
    shippingAddress,
    checkoutIdentity,
    canFetchRates,
    userInfo.country,
    userInfo.currencyRate ?? 1,
    userInfo.currency ?? 'CAD',
  );

  const payPalCheckout = usePayPalCheckout();
  const {
    isPlacingOrder,
    isCapturing,
    isOpeningPayPal,
    orderError,
    captureError,
    captureResult,
    createdOrderId,
    checkoutNotice,
    startPayPalCheckout,
    continuePayPalCheckout,
  } = payPalCheckout;
  const showProcessingOverlay =
    payPalCheckout.isPayPalCapturing ||
    payPalCheckout.isPayPalBrowserPending ||
    payPalCheckout.isPayPalResuming;

  useClearCartOnSuccessfulCheckout(captureResult, cart, authUserId);

  const requiresShippingSelection = cartHasShippableItems(cart);
  const currency = userInfo.currency ?? 'CAD';
  const currencyRate = userInfo.currencyRate ?? 1;
  // The option chosen on this screen decides whether the AFOMA surcharge is in the subtotal.
  const subtotalCad = useMemo(
    () => getCartSubtotalCad(applyShippingSelectionsToCart(cart, selectedOptions, shippingGroups), userInfo),
    [cart, selectedOptions, shippingGroups, userInfo],
  );
  const shippingCad = useMemo(
    () =>
      resolveCartShippingCad(
        cart,
        totalShippingRate,
        fetchedShippingRate,
        selectedOptions,
        currencyRate,
      ),
    [cart, currencyRate, fetchedShippingRate, selectedOptions, totalShippingRate],
  );
  const shippingAmountCad = canFetchRates
    ? resolveWebParityShippingTotal(fetchedShippingRate, shippingCad)
    : 0;
  const checkoutTotals = useMemo(
    () =>
      calculateCartTotals({
        subtotalCad,
        shippingCad: shippingAmountCad,
        discountCad,
        currencyRate,
        currency,
        shippingPending: requiresShippingSelection && selectedOptions.length === 0,
      }),
    [
      currency,
      currencyRate,
      discountCad,
      requiresShippingSelection,
      selectedOptions.length,
      shippingAmountCad,
      subtotalCad,
    ],
  );
  const checkoutParams = useMemo(
    () => ({
      identity: checkoutIdentity,
      cart,
      shippingAddress,
      selectedOptions,
      totals: {
        subTotal: subtotalCad,
        shippingTotal: shippingAmountCad,
        grandTotal: checkoutTotals.displayTotal ?? subtotalCad + shippingAmountCad,
      },
      currency,
      conversionRate: currencyRate,
      couponCode: appliedCoupon?.couponCode,
    }),
    [
      appliedCoupon?.couponCode,
      cart,
      checkoutIdentity,
      checkoutTotals.displayTotal,
      currency,
      currencyRate,
      selectedOptions,
      shippingAddress,
      shippingAmountCad,
      subtotalCad,
    ],
  );
  const paymentError = getPayPalCheckoutErrorMessage(
    orderError,
    captureError,
    checkoutNotice,
    Boolean(captureResult),
  );

  const handlePlaceOrderPress = async () => {
    if (isPlacingOrder || isEstablishingGuest) {
      return;
    }

    setFormNotice(null);
    const isValid = validateAddress();

    if (!isValid) {
      return;
    }

    if (requiresShippingSelection && selectedOptions.length === 0) {
      setFormNotice('Select a shipping option before placing your order.');
      return;
    }

    if (isShippingLoading) {
      setFormNotice('Please wait for shipping rates to finish loading.');
      return;
    }

    if (shippingError) {
      setFormNotice('Fix shipping rate errors before placing your order.');
      return;
    }

    try {
      const identity = isAuthenticated && checkoutIdentity
        ? checkoutIdentity
        : await establishGuestCheckout(shippingAddress);

      await startPayPalCheckout({
        ...checkoutParams,
        identity,
      });
    } catch (err) {
      setFormNotice(formatPayPalCheckoutFailure(err, 'Failed to prepare checkout'));
    }
  };

  const handlePayWithPayPalPress = async () => {
    if (!createdOrderId || isCapturing || isOpeningPayPal || !checkoutIdentity) {
      return;
    }

    let identity = checkoutIdentity;
    if (!isAuthenticated) {
      try {
        identity = await establishGuestCheckout(shippingAddress);
      } catch (err) {
        setFormNotice(formatPayPalCheckoutFailure(err, 'Failed to prepare guest checkout'));
        return;
      }
    }

    await continuePayPalCheckout(createdOrderId, {
      ...checkoutParams,
      identity,
    });
  };

  if (!isAuthorized) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.stateText}>Loading checkout...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.primaryButton} onPress={() => void retry()}>
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (entries.length === 0 && !captureResult && !createdOrderId) {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.title}>Nothing to checkout</Text>
        <Text style={styles.subtitle}>Your cart is empty. Add items before checkout.</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => navigateToCartTab(rootNavigation)}
        >
          <Text style={styles.primaryButtonText}>Back to Cart</Text>
        </Pressable>
      </View>
    );
  }

  if (createdOrderId) {
    if (captureResult) {
      return (
        <>
          <CheckoutConfirmingOverlay visible={showProcessingOverlay} />
          <View style={styles.centeredState}>
          <Text style={styles.paymentSuccessTitle}>Payment successful</Text>
          <Text style={styles.subtitle}>
            Your PayPal payment was captured successfully.
          </Text>
          <View style={styles.successBox}>
            {captureResult.details.map((detail) => (
              <View key={detail.label} style={styles.successDetailRow}>
                <Text style={styles.successLabel}>{detail.label}</Text>
                <Text style={styles.successValue}>{detail.value}</Text>
              </View>
            ))}
          </View>
          <Pressable style={styles.primaryButton} onPress={() => navigateToHomeTab(rootNavigation)}>
            <Text style={styles.primaryButtonText}>Continue Shopping</Text>
          </Pressable>
          </View>
        </>
      );
    }

    return (
      <>
        <CheckoutConfirmingOverlay visible={showProcessingOverlay} />
        <View style={styles.centeredState}>
        <Text style={styles.title}>Order placed</Text>
        <Text style={styles.subtitle}>
          Your order was created. Complete payment with PayPal to finish checkout.
        </Text>
        <View style={styles.successBox}>
          <Text style={styles.successLabel}>Order ID</Text>
          <Text style={styles.successValue}>{createdOrderId}</Text>
        </View>

        {paymentError ? (
          <View style={[styles.noticeBox, styles.noticeError, styles.successNotice]}>
            <Text style={[styles.noticeText, styles.noticeTextError]}>{paymentError}</Text>
          </View>
        ) : null}

        <Pressable
          style={[styles.payPalButton, isCapturing && styles.payPalButtonDisabled]}
          disabled={isCapturing}
          onPress={() => void handlePayWithPayPalPress()}
        >
          {isCapturing ? (
            <ActivityIndicator color={colors.surfaceWhite} />
          ) : (
            <Text style={styles.payPalButtonText}>Pay with PayPal</Text>
          )}
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => navigateToHomeTab(rootNavigation)}>
          <Text style={styles.secondaryButtonText}>Continue Shopping</Text>
        </Pressable>
        </View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: footerInset + 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={onMarketplaceScroll}
        {...marketplaceScrollProps}
        renderItem={({ item }) => (
          <CartLineItemRow itemId={item.id} line={item.line} showRemove={false} />
        )}
        ListHeaderComponent={
          <View style={styles.checkoutHeader}>
            <Text style={styles.title}>Checkout</Text>
          </View>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <View style={styles.sectionBox}>
              <Text style={styles.sectionTitle}>Shipping Address</Text>
              <ShippingAddressForm
                value={shippingAddress}
                errors={addressErrors}
                onChange={updateField}
                onSelectAddress={applyAddress}
              />
            </View>

            <View style={styles.sectionBox}>
              <Text style={styles.sectionTitle}>Shipping Method</Text>
              <ShippingOptionsSection
                groups={shippingGroups}
                selectedOptionBySeller={selectedOptionBySeller}
                onSelectOption={selectOption}
                isLoading={isShippingLoading}
                error={shippingError}
                onRetry={() => void retryShipping()}
                canRetry={canRetryShipping}
                canFetchRates={canFetchRates}
                hasMultipleSellers={hasMultipleSellers}
              />
            </View>

            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>
                  {formatProductPrice(checkoutTotals.displaySubtotal, currency)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Shipping</Text>
                <Text style={styles.summaryValue}>
                  {checkoutTotals.displayShipping != null
                    ? formatProductPrice(checkoutTotals.displayShipping, currency)
                    : '—'}
                </Text>
              </View>
              {selectedOptions.length === 1 ? (
                <Text style={styles.selectedShippingText}>{selectedOptions[0].label}</Text>
              ) : null}
              {selectedOptions.length > 1 ? (
                <Text style={styles.selectedShippingText}>
                  {selectedOptions.length} shipping options selected
                </Text>
              ) : null}
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>
                  {checkoutTotals.displayTotal != null
                    ? formatProductPrice(checkoutTotals.displayTotal, currency)
                    : '—'}
                </Text>
              </View>
            </View>

            {guestError ? (
              <View style={[styles.noticeBox, styles.noticeError]}>
                <Text style={[styles.noticeText, styles.noticeTextError]}>{guestError}</Text>
              </View>
            ) : null}

            {formNotice ? (
              <View style={[styles.noticeBox, styles.noticeInfo]}>
                <Text style={[styles.noticeText, styles.noticeTextInfo]}>{formNotice}</Text>
              </View>
            ) : null}

            {orderError ? (
              <View style={[styles.noticeBox, styles.noticeError]}>
                <Text style={[styles.noticeText, styles.noticeTextError]}>{orderError}</Text>
              </View>
            ) : null}

            <Pressable
              style={[
                styles.placeOrderButton,
                (isPlacingOrder || isShippingLoading || isEstablishingGuest) &&
                  styles.placeOrderButtonDisabled,
              ]}
              disabled={isPlacingOrder || isShippingLoading || isEstablishingGuest}
              onPress={() => void handlePlaceOrderPress()}
            >
              {isPlacingOrder || isEstablishingGuest ? (
                <ActivityIndicator color={colors.surfaceWhite} />
              ) : (
                <Text style={styles.placeOrderButtonText}>Place Order</Text>
              )}
            </Pressable>
            <Text style={styles.disabledNote}>Payment is completed on the next screen.</Text>
          </View>
        }
      />
      <CheckoutConfirmingOverlay visible={showProcessingOverlay} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  footer: {
    gap: 16,
    marginTop: 8,
  },
  checkoutHeader: {
    gap: 12,
    marginBottom: 8,
  },
  guestBanner: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  guestBannerText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.warningText,
  },
  signInLink: {
    alignSelf: 'flex-start',
  },
  signInLinkText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandBlue,
  },
  sectionBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  summaryBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  selectedShippingText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  totalRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  noticeBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  noticeInfo: {
    backgroundColor: colors.warningBg,
    borderColor: colors.border,
  },
  noticeError: {
    backgroundColor: colors.errorBg,
    borderColor: colors.errorBorder,
  },
  noticeText: {
    fontSize: 14,
    lineHeight: 20,
  },
  noticeTextInfo: {
    color: colors.warningText,
  },
  noticeTextError: {
    color: colors.error,
  },
  placeOrderButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeOrderButtonDisabled: {
    opacity: 0.6,
  },
  placeOrderButtonText: {
    color: colors.surfaceWhite,
    fontSize: 16,
    fontWeight: '700',
  },
  disabledNote: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
  },
  successBox: {
    width: '100%',
    maxWidth: 360,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.success,
    gap: 10,
  },
  successDetailRow: {
    gap: 4,
  },
  successNotice: {
    width: '100%',
    maxWidth: 360,
  },
  paymentSuccessTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.success,
    textAlign: 'center',
  },
  payPalButton: {
    backgroundColor: '#003087',
    borderRadius: 10,
    minHeight: 50,
    minWidth: 220,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  payPalButtonDisabled: {
    opacity: 0.6,
  },
  payPalButtonText: {
    color: colors.surfaceWhite,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    minWidth: 180,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surfaceWhite,
  },
  secondaryButtonText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  successLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
    textTransform: 'uppercase',
  },
  successValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  stateText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    textAlign: 'center',
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    minWidth: 180,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.surfaceWhite,
    fontSize: 15,
    fontWeight: '600',
  },
});
