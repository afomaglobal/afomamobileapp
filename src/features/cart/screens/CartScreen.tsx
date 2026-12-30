import { omitKeys } from '../../../utils/geoFields';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { usePricing } from '../../../app/providers/PricingProvider';
import {
  marketplaceScrollProps,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { colors, spacing } from '../../../design-system';
import { motion } from '../../../design-system/motion';
import { useAuth } from '../../auth/hooks/useAuth';
import { authReturnTo, openAuthLogin } from '../../auth/utils/authNavigation';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { getProductRouteId } from '../../products/utils/productDisplay';
import { navigateToCatalogListing } from '../../services/utils/serviceDetailNavigation';
import type { SelectedAttributes } from '../../products/utils/productVariations';
import {
  navigateToBrowseTab,
  navigateToHomeTab,
} from '../../../app/navigation/shoppingNavigation';
import type { MainTabParamList, RootStackParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import { CheckoutStepIndicator } from '../../checkout/components/CheckoutStepIndicator';
import { CartGuestAddressModal } from '../components/CartGuestAddressModal';
import { DeliveryAddressSheet } from '../../checkout/components/DeliveryAddressSheet';
import { ShippingOptionsSheet } from '../components/ShippingOptionsSheet';
import { CartLineItemRow } from '../components/CartLineItemRow';
import { CartRecommendationsSection } from '../components/CartRecommendationsSection';
import { CartScreenHeader } from '../components/CartScreenHeader';
import { CartShippingRows } from '../components/CartShippingRows';
import { DeliverToRow } from '../../checkout/components/DeliverToRow';
import { CartPhoneModal } from '../components/CartPhoneModal';
import { CartOrderSummaryCard } from '../components/CartOrderSummaryCard';
import { CartSummarySheet } from '../components/CartSummarySheet';
import { CartVariationSheet, buildCartVariationSelections } from '../components/CartVariationSheet';
import { useCart } from '../hooks/useCart';
import { useCartContactPrompt } from '../hooks/useCartContactPrompt';
import { useCartShipping } from '../hooks/useCartShipping';
import { isProductHiddenInApp } from '../../products/utils/mobileCatalogPolicy';
import { useCartCoupon } from '../hooks/useCartCoupon';
import { useCartRecommendations } from '../hooks/useCartRecommendations';
import {
  getCartLineDisplayAmount,
  getCartSubtotalCad,
  getSelectedCartDisplaySubtotal,
} from '../utils/cartPricing';
import { calculateCartTotals } from '../utils/cartTotals';
import { couponDiscountCad, couponDiscountLabel } from '../utils/couponDiscount';
import { cartHasShippableItems } from '../../checkout/utils/buildCheckoutOrderPayload';
import {
  isCartShippingPending,
  resolveCartShippingCad,
} from '../utils/resolveCartShipping';
import {
  emptyShippingAddress,
  type ShippingAddressField,
} from '../../checkout/types/shippingAddress';
import {
  updateShippingAddressField,
  validateCheckoutContactAddress,
  validateShippingAddress,
} from '../../checkout/utils/validateShippingAddress';

type Props = BottomTabScreenProps<MainTabParamList, 'CartTab'>;

type CartNavigationProp = CompositeNavigationProp<
  BottomTabScreenProps<MainTabParamList, 'CartTab'>['navigation'],
  CompositeNavigationProp<
    NativeStackNavigationProp<ShoppingStackParamList>,
    NativeStackNavigationProp<RootStackParamList>
  >
>;

function CartItemSpacer() {
  return <View style={styles.itemSpacer} />;
}

export function CartScreen({ route, navigation }: Props) {
  const insets = useSafeAreaInsets();
  const onMarketplaceScroll = useMarketplaceScrollHandler({ hideFooterOnScroll: false });
  const rootNavigation = useNavigation<CartNavigationProp>();
  const pendingHighlightId = route.params?.highlightItemId;
  const [emphasizedItemId, setEmphasizedItemId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  const { user, isAuthenticated } = useAuth();
  const authUserId = resolveBackendUserDocumentId(user);
  const { userInfo } = usePricing();
  const currency = userInfo.currency ?? 'CAD';
  const currencyRate = userInfo.currencyRate ?? 1;

  const {
    cart,
    entries,
    subTotal,
    totalShippingRate,
    fetchedShippingRate,
    isLoading,
    error,
    removingItemId,
    updatingItemId,
    retry,
    removeItem,
    updateQuantity,
    updateVariations,
    replaceCart,
    setShippingTotals,
    getCartLineKeys,
    getLatestCart,
  } = useCart();

  const [modalAddress, setModalAddress] = useState(emptyShippingAddress());
  const [modalErrors, setModalErrors] = useState<Partial<Record<ShippingAddressField, string>>>({});
  const [variationItemId, setVariationItemId] = useState<string | null>(null);
  const [variationError, setVariationError] = useState<string | null>(null);

  // Checkout always covers the whole cart: no per-item tick boxes, so what the buyer sees here is
  // exactly what the payment screen prices and charges.
  const selectedItemIds = useMemo(() => new Set(entries.map((entry) => entry.id)), [entries]);

  const filteredSelectedCart = useMemo(() => {
    const next: typeof cart = {};
    for (const itemId of selectedItemIds) {
      if (cart[itemId]) {
        next[itemId] = cart[itemId];
      }
    }
    return next;
  }, [cart, selectedItemIds]);

  const cartShipping = useCartShipping({
    cart,
    checkoutCart: filteredSelectedCart,
    user,
    authUserId,
    replaceCart,
    setShippingTotals,
    getCartLineKeys,
    getLatestCart,
  });

  useEffect(() => {
    if (!pendingHighlightId) {
      return;
    }

    setEmphasizedItemId(pendingHighlightId);
    navigation.setParams({ highlightItemId: undefined });
  }, [navigation, pendingHighlightId]);

  useEffect(() => {
    if (!emphasizedItemId || entries.length === 0) {
      return;
    }

    const index = entries.findIndex((entry) => entry.id === emphasizedItemId);
    if (index < 0) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.2,
      });
    });

    const clearTimer = setTimeout(() => {
      setEmphasizedItemId(null);
    }, motion.majorTransitionMs + motion.screenEnterMs + motion.contentFadeMs + 120);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(clearTimer);
    };
  }, [emphasizedItemId, entries]);

  useEffect(() => {
    if (cartShipping.addressModalVisible) {
      setModalAddress(cartShipping.shippingAddress);
      setModalErrors({});
    }
  }, [cartShipping.addressModalVisible, cartShipping.shippingAddress]);

  const {
    appliedCoupon,
    isApplying: isApplyingCoupon,
    couponMessage,
    couponError,
    applyPromoCode,
    clearCoupon,
  } = useCartCoupon(
    authUserId,
    user?.email,
    cart,
    cartShipping.isLoadingAuthAddress ||
      cartShipping.isLoading ||
      (cartShipping.shippingContext.canFetchRates && !cartShipping.shippingRatesSynced && !cartShipping.error),
  );

  const cartProductIds = useMemo(
    () =>
      entries
        .map(({ line }) => getProductRouteId(line.productData ?? {}))
        .filter((id): id is string => Boolean(id)),
    [entries],
  );

  const { products: recommendations, isLoading: isRecommendationsLoading } =
    useCartRecommendations(cartProductIds);

  const selectedEntries = useMemo(
    () => entries.filter((entry) => selectedItemIds.has(entry.id)),
    [entries, selectedItemIds],
  );

  const selectedSubTotalCad = useMemo(
    () => getCartSubtotalCad(filteredSelectedCart, userInfo),
    [filteredSelectedCart, userInfo],
  );

  const displaySubTotal = useMemo(
    () => getSelectedCartDisplaySubtotal(cart, selectedItemIds, userInfo),
    [cart, selectedItemIds, userInfo],
  );

  const selectedRequiresShipping = useMemo(
    () => cartHasShippableItems(filteredSelectedCart),
    [filteredSelectedCart],
  );

  const contactPrompt = useCartContactPrompt({
    enabled: Boolean(authUserId && user?.accessToken) && entries.length > 0,
    shippingAddress: cartShipping.shippingAddress,
    requiresShipping: selectedRequiresShipping,
    isLoadingAddress: cartShipping.isLoadingAuthAddress,
    addressLoadFailed: Boolean(cartShipping.authAddressError),
    reloadAddress: cartShipping.reloadAuthAddress,
    openAddress: cartShipping.openDeliveryDetails,
  });

  const shippingCad = useMemo(
    () =>
      resolveCartShippingCad(
        filteredSelectedCart,
        totalShippingRate,
        fetchedShippingRate,
        cartShipping.selectedOptions,
        currencyRate,
      ),
    [
      currencyRate,
      filteredSelectedCart,
      cartShipping.selectedOptions,
      fetchedShippingRate,
      totalShippingRate,
    ],
  );
  const shippingPending =
    selectedItemIds.size === 0 ||
    (selectedRequiresShipping &&
      (cartShipping.shippingContext.needsDeliveryDetails ||
        !cartShipping.shippingRatesSynced ||
        isCartShippingPending(
          filteredSelectedCart,
          cartShipping.selectedOptions,
          cartShipping.groups,
        ))) ||
    (!selectedRequiresShipping && cartShipping.shippingContext.needsDeliveryDetails);

  // True while carrier rates for the current selection are being fetched, so totals can say
  // "Calculating…" instead of showing an unexplained dash.
  const shippingCalculating =
    selectedItemIds.size > 0 &&
    selectedRequiresShipping &&
    !cartShipping.shippingContext.needsDeliveryDetails &&
    !cartShipping.error &&
    (cartShipping.isLoadingAuthAddress ||
      cartShipping.isLoading ||
      (cartShipping.shippingContext.canFetchRates && !cartShipping.shippingRatesSynced));

  const totals = useMemo(
    () =>
      calculateCartTotals({
        subtotalCad: selectedSubTotalCad,
        shippingCad,
        discountCad: couponDiscountCad(filteredSelectedCart, appliedCoupon),
        currencyRate,
        currency,
        shippingPending,
      }),
    [appliedCoupon, currency, currencyRate, filteredSelectedCart, selectedSubTotalCad, shippingCad, shippingPending],
  );

  const selectedItemCount = selectedEntries.length;
  // Digital products and hidden categories can't be bought in the mobile apps
  // (mobileCatalogPolicy). A cart synced from the website may still contain one, so block checkout.
  const selectedHasDigitalItem = selectedEntries.some((entry) =>
    isProductHiddenInApp(entry.line?.productData),
  );
  const editingVariationLine = variationItemId ? cart[variationItemId] ?? null : null;

  const handleBackFromCart = () => {
    if (rootNavigation.canGoBack()) {
      rootNavigation.goBack();
    } else {
      navigateToHomeTab(rootNavigation);
    }
  };

  const handleSaveVariations = async (selectedAttributes: SelectedAttributes) => {
    if (!variationItemId || !editingVariationLine?.productData) {
      return;
    }

    setVariationError(null);

    try {
      const selectedVariations = buildCartVariationSelections(
        editingVariationLine.productData,
        selectedAttributes,
      );
      const nextCartKey = await updateVariations(variationItemId, selectedVariations);
      if (nextCartKey && nextCartKey !== variationItemId) {
        setEmphasizedItemId(nextCartKey);
      }
      setVariationItemId(null);
    } catch (err) {
      setVariationError(err instanceof Error ? err.message : 'Failed to update options.');
    }
  };

  const handleSubmitDeliveryDetails = () => {
    const validation = selectedRequiresShipping
      ? validateShippingAddress(modalAddress)
      : validateCheckoutContactAddress(modalAddress);
    if (!validation.isValid) {
      setModalErrors(validation.errors);
      return;
    }

    void cartShipping.submitDeliveryDetails(modalAddress).catch(() => {
      // Error surfaced via cartShipping.addressError in modal.
    });
  };

  const handleModalAddressChange = (field: ShippingAddressField, value: string) => {
    setModalAddress((current) => updateShippingAddressField(current, field, value));
    setModalErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleModalAddressSelect = (patch: Partial<typeof modalAddress>) => {
    setModalAddress((current) => ({ ...current, ...patch }));
    setModalErrors((current) => omitKeys(current, patch));
  };

  if (error && entries.length === 0 && !isLoading) {
    return (
      <View style={[styles.centeredState, { paddingTop: insets.top }]}>
        <AppText variant="bodySmall" color="error">
          {error}
        </AppText>
        <AppButton label="Try again" onPress={() => void retry()} />
      </View>
    );
  }

  if (isLoading && entries.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <CartScreenHeader onBack={handleBackFromCart} />
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={[styles.centeredState, { paddingTop: insets.top }]}>
        <AppText variant="h2">Your cart is empty</AppText>
        <AppText variant="body" style={styles.centeredCopy}>
          Browse categories and add products to your cart.
        </AppText>
        <AppButton label="Continue shopping" onPress={() => navigateToHomeTab(rootNavigation)} fullWidth />
        <AppButton
          label="Browse categories"
          variant="outline"
          onPress={() => navigateToBrowseTab(rootNavigation)}
          fullWidth
        />
      </View>
    );
  }

  const showCheckoutAuthGate =
    !isAuthenticated && !cartShipping.shippingContext.hasCheckoutIdentity;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <CartScreenHeader onBack={handleBackFromCart} itemCount={selectedItemCount} />

      <View style={styles.stepsWrap}>
        <CheckoutStepIndicator currentStep="cart" />
      </View>

      {selectedHasDigitalItem ? (
        <View style={styles.digitalNotice}>
          <AppText variant="bodySmall" color="error">
            Your cart contains an item that isn&apos;t available for purchase in the app. Remove it
            to continue.
          </AppText>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        style={styles.list}
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onScroll={onMarketplaceScroll}
        {...marketplaceScrollProps}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({
            offset: info.averageItemLength * info.index,
            animated: true,
          });
        }}
        ItemSeparatorComponent={CartItemSpacer}
        renderItem={({ item }) => (
          <CartLineItemRow
            itemId={item.id}
            line={item.line}
            currency={currency}
            displayLineTotal={getCartLineDisplayAmount(item.line, cart, userInfo)}
            emphasized={item.id === emphasizedItemId}
            onRemove={(itemId) => void removeItem(itemId)}
            onQuantityChange={(itemId, nextQuantity) => void updateQuantity(itemId, nextQuantity)}
            onEditVariations={(itemId) => {
              setVariationError(null);
              setVariationItemId(itemId);
            }}
            isRemoving={removingItemId === item.id}
            showRemove
          />
        )}
        ListHeaderComponent={
          selectedRequiresShipping ? (
            <DeliverToRow
              address={cartShipping.shippingAddress}
              isLoading={cartShipping.isLoadingAuthAddress}
              missing={cartShipping.shippingContext.needsDeliveryDetails}
              guest={!isAuthenticated}
              onChange={cartShipping.openDeliveryDetails}
            />
          ) : null
        }
        ListFooterComponent={
          <View style={styles.footerContent}>
            {selectedRequiresShipping && !cartShipping.shippingContext.needsDeliveryDetails ? (
              <CartShippingRows
                isLoading={cartShipping.isLoading}
                isRefreshingRates={cartShipping.isRefreshingRates}
                error={cartShipping.error}
                shippingAddress={cartShipping.shippingAddress}
                groups={cartShipping.groups}
                selectedOptions={cartShipping.selectedOptions}
                currency={currency}
                onOpenShippingOptions={cartShipping.openShippingOptions}
                onRetry={() => void cartShipping.retry()}
              />
            ) : null}

            <CartOrderSummaryCard
              currency={currency}
              itemCount={selectedItemCount}
              subTotal={displaySubTotal}
              discountAmount={totals.displayDiscount}
              discountLabel={couponDiscountLabel(appliedCoupon)}
              ships={selectedRequiresShipping}
              shippingAmount={totals.displayShipping}
              serviceChargeAmount={totals.displayServiceCharge}
              total={totals.displayTotal}
              shippingPending={shippingPending}
              shippingCalculating={shippingCalculating}
              onApplyPromo={applyPromoCode}
              onRemovePromo={clearCoupon}
              isApplyingCoupon={isApplyingCoupon}
              appliedCode={appliedCoupon?.couponCode}
              couponError={couponError}
              couponMessage={couponMessage}
            />

            <CartRecommendationsSection
              products={recommendations}
              isLoading={isRecommendationsLoading}
              currency={currency}
              onProductPress={(product) => navigateToCatalogListing(rootNavigation, product)}
            />
          </View>
        }
      />

      <CartSummarySheet
        currency={currency}
        total={totals.displayTotal}
        shippingPending={shippingPending}
        shippingCalculating={shippingCalculating}
        checkoutDisabled={
          (!cartShipping.canProceedToCheckout && !contactPrompt.needsPhone) ||
          selectedItemCount === 0 ||
          selectedHasDigitalItem
        }
        showAuthGate={showCheckoutAuthGate}
        authGateMessage={
          selectedRequiresShipping
            ? 'Sign in or continue as guest to calculate shipping and pay.'
            : 'Sign in or continue as guest to complete checkout.'
        }
        onSignIn={() => openAuthLogin(rootNavigation, authReturnTo.cartTab())}
        onContinueAsGuest={cartShipping.openDeliveryDetails}
        hasFooterTabs
        onCheckout={() => {
          if (contactPrompt.needsPhone) {
            contactPrompt.openPhoneModal();
            return;
          }
          rootNavigation.navigate('Payment');
        }}
      />

      <DeliveryAddressSheet
        visible={cartShipping.deliveryAddressSheetVisible}
        user={user}
        userId={authUserId}
        onClose={() => cartShipping.setDeliveryAddressSheetVisible(false)}
        onSelectAddress={(address) => cartShipping.selectSavedAddress(address)}
      />

      {contactPrompt.phoneModalVisible && authUserId ? (
        <CartPhoneModal
          userId={authUserId}
          country={user?.countryCode || user?.country}
          onClose={contactPrompt.closePhoneModal}
          onSaved={(phone) => {
            contactPrompt.closePhoneModal();
            cartShipping.applyPhone(phone);
          }}
        />
      ) : null}

      <ShippingOptionsSheet
        visible={cartShipping.shippingOptionsSheetVisible}
        groups={cartShipping.groups}
        selectedOptionBySeller={cartShipping.selectedOptionBySeller}
        hasMultipleSellers={cartShipping.hasMultipleSellers}
        isLoading={cartShipping.isLoading}
        error={cartShipping.error}
        onClose={() => cartShipping.setShippingOptionsSheetVisible(false)}
        onRetry={() => void cartShipping.retry()}
        onConfirm={cartShipping.confirmShippingOptions}
      />

      <CartGuestAddressModal
        visible={cartShipping.addressModalVisible}
        value={modalAddress}
        errors={modalErrors}
        isSubmitting={cartShipping.isSavingAddress}
        errorMessage={cartShipping.addressError}
        onChange={handleModalAddressChange}
        onSelectAddress={handleModalAddressSelect}
        onSubmit={handleSubmitDeliveryDetails}
        onClose={() => cartShipping.setAddressModalVisible(false)}
      />

      <CartVariationSheet
        visible={variationItemId !== null}
        itemId={variationItemId}
        line={editingVariationLine}
        isSaving={Boolean(variationItemId && updatingItemId === variationItemId)}
        errorMessage={variationError}
        onClose={() => {
          setVariationItemId(null);
          setVariationError(null);
        }}
        onSave={(selectedAttributes) => {
          void handleSaveVariations(selectedAttributes);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  digitalNotice: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stepsWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  itemSpacer: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
  },
  footerContent: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  centeredState: {
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  centeredCopy: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});
