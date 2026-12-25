import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';

import { AppText } from '../../../components/ui/AppText';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import {
  marketplaceScrollProps,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import type { CartLineItem } from '../../../services/types/cart';
import { formatCodeMoney } from '../../../utils/currencyFormat';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import {
  AddressCard,
  ButtonRow,
  InfoCard,
  ItemsCard,
  MoneyRows,
  OrderButton,
  OrderPage,
  OrderTitle,
  ProgressCard,
  type ItemView,
} from '../components/OrderCards';
import { DeliveryCheckSection } from '../components/DeliveryCheckSection';
import { ReviewSheet } from '../components/ReviewSheet';
import { useCancelOrder } from '../hooks/useCancelOrder';
import { useOrderDetail } from '../hooks/useOrderDetail';
import { useOrderReceipt } from '../hooks/useOrderReceipt';
import { getDownloadableProductUrl } from '../utils/orderDisplay';
import {
  calculateOrderGrandTotal,
  calculateOrderItemLineTotal,
  calculateOrderItemsSubTotal,
  calculateOrderItemUnitPrice,
  calculateOrderServiceFees,
  calculateOrderShippingTotal,
  calculateOrderTotalCad,
  formatOrderMoney,
  getOrderCurrency,
} from '../utils/orderPricing';
import {
  addressLines,
  buyerName,
  cancelRule,
  isParcel,
  itemState,
  orderProgress,
  paymentText,
  shopNameOf,
  shopsOf,
  type PageOrder,
} from '../utils/orderProgress';
import { canReview } from '../utils/orderReview';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'OrderDetail'>;

/** What the buyer sees and can do for one item. */
function viewOf(line: CartLineItem, order: PageOrder, onReview: (line: CartLineItem) => void): ItemView {
  const coupon = Number((line as { pricing?: { discountAmount?: number } }).pricing?.discountAmount) || 0;
  const name = line.productData?.productName ?? 'Item';
  const review = canReview(line, order);
  const file = itemState(line, order).key === 'ready' && getDownloadableProductUrl(line);
  return {
    unit: formatOrderMoney(order, calculateOrderItemUnitPrice(line, order)),
    total: formatOrderMoney(order, calculateOrderItemLineTotal(line, order)),
    facts: [coupon > 0 && `Coupon: -${formatOrderMoney(order, coupon)}`, line.remark && `Your note: ${line.remark}`],
    action: file || review ? (
      <ButtonRow>
        {file ? (
          <OrderButton
            label="Download"
            accessibilityLabel={`Download: ${name}`}
            onPress={() => void Linking.openURL(file).catch(() => undefined)}
          />
        ) : null}
        {review ? (
          <OrderButton label="Write Review" accessibilityLabel={`Write Review: ${name}`} onPress={() => onReview(line)} />
        ) : null}
      </ButtonRow>
    ) : null,
  };
}

function PaymentCard({ order }: { order: PageOrder }) {
  const fee = calculateOrderServiceFees(order);
  const shipping = calculateOrderShippingTotal(order);
  const cad = getOrderCurrency(order).toUpperCase() === 'CAD' ? 0 : calculateOrderTotalCad(order);
  const money = (amount: number) => formatOrderMoney(order, amount);
  return (
    <InfoCard icon="card-outline" title="Payment">
      <MoneyRows
        rows={[
          ['Items', money(calculateOrderItemsSubTotal(order))],
          ...(order.cart?.some(isParcel) || shipping > 0 ? [['Shipping', money(shipping)]] : []),
          ...(fee > 0 ? [['Service fee', money(fee)]] : []),
        ]}
        total={[money(calculateOrderGrandTotal(order))]}
      />
      <AppText variant="bodySmall">
        {[paymentText(order), cad > 0 && `${formatCodeMoney(cad)} in total`].filter(Boolean).join(' · ')}
      </AppText>
    </InfoCard>
  );
}

export function OrderDetailScreen({ route, navigation }: Props) {
  const { orderId, initialOrder } = route.params;
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const returnTo = useMemo(() => authReturnTo.orderDetail(orderId, initialOrder), [initialOrder, orderId]);
  const { isAuthorized } = useRequireAuth(returnTo);
  const { user } = useAuth();
  const [reviewing, setReviewing] = useState<CartLineItem | null>(null);
  const { order, isRefreshing, error, isNotFound, refresh, syncSessionPatch, applyOrderUpdate } = useOrderDetail(
    isAuthorized ? orderId : '',
    initialOrder,
  );
  const shown: PageOrder | undefined = order ?? initialOrder;

  const { cancelOrder, isCancelling, cancelError, clearCancelError } = useCancelOrder(orderId, () => {
    applyOrderUpdate({ ...(shown ?? {}), _id: orderId, status: 'Cancelled' });
    void refresh();
  });
  const { downloadReceipt, isDownloadingReceipt } = useOrderReceipt(orderId);

  useFocusEffect(
    useCallback(() => {
      syncSessionPatch();
    }, [syncSessionPatch]),
  );

  const { allowed, reason } = cancelRule(shown ?? {});
  const address = shown?.cart?.some(isParcel) ? [buyerName(shown.userInfo), ...addressLines(shown.userInfo)].filter(Boolean) : [];
  const askCancel = () =>
    Alert.alert('Cancel Order', 'Are you sure you want to cancel this whole order?', [
      { text: 'Keep Order', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: () => {
          clearCancelError();
          void cancelOrder();
        },
      },
    ]);

  return (
    <OrderPage
      ready={isAuthorized && Boolean(shown)}
      error={error}
      isNotFound={isNotFound}
      isRefreshing={isRefreshing}
      onRefresh={() => void refresh()}
      onScroll={onMarketplaceScroll}
      {...marketplaceScrollProps}
    >
      {shown ? (
        <>
          <OrderTitle order={shown}>
            <ButtonRow>
              <OrderButton label="Contact Seller" onPress={() => navigation.navigate('ChatList')} />
              {shown.paymentStatus === 'PaymentDone' ? (
                <OrderButton label="Download Receipt" kind="main" loading={isDownloadingReceipt} onPress={() => void downloadReceipt()} />
              ) : null}
            </ButtonRow>
          </OrderTitle>
          <ProgressCard order={shown} progress={orderProgress(shown)} />
          <DeliveryCheckSection order={shown} orderId={orderId} onChanged={() => void refresh()} />
          {shopsOf(shown).map((shop) => (
            <ItemsCard
              key={shop.id}
              title={shopNameOf(shop.seller) || 'Shop'}
              lines={shop.lines}
              order={shown}
              viewOf={(line) => viewOf(line, shown, setReviewing)}
            />
          ))}
          {address.length ? <AddressCard lines={address} /> : null}
          <PaymentCard order={shown} />
          {cancelError ? (
            <AppText variant="bodySmall" color="error" accessibilityRole="alert">
              {cancelError}
            </AppText>
          ) : null}
          {allowed ? <OrderButton label="Cancel Order" kind="danger" loading={isCancelling} onPress={askCancel} /> : null}
          {reason ? <AppText variant="bodySmall">{reason}</AppText> : null}
          <ReviewSheet line={reviewing} userId={resolveBackendUserDocumentId(user)} onClose={() => setReviewing(null)} />
        </>
      ) : null}
    </OrderPage>
  );
}
