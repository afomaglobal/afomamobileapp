import { useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors } from '../../../design-system/colors';
import { spacing } from '../../../design-system/spacing';
import type { CartLineItem } from '../../../services/types/cart';
import { formatCodeMoney, formatLocalMoney } from '../../../utils/currencyFormat';
import { completePhone } from '../../../utils/phoneNumber';
import { getAdminCustomerPhone } from '../../admin/order-management/utils/adminOrderDetailDisplay';
import { adminOrderCadTotals, adminOrderLineCad, adminOrderLineSeller, adminOrderSellerItemsText } from '../../admin/utils/adminMoney';
import {
  calculateSellerOrderItemsSubTotal,
  calculateSellerOrderLineTotal,
  calculateSellerOrderLineUnitPrice,
  formatSellerOrderMoney,
} from '../../seller/orders/utils/sellerOrderPricing';
import { getDownloadableProductUrl, isDownloadableLine } from '../utils/orderDisplay';
import { liveLines, manageProgress, nextStep, statusChoices } from '../utils/orderManage';
import {
  calculateOrderGrandTotal,
  calculateOrderItemsSubTotal,
  calculateOrderServiceFees,
  calculateOrderShippingTotal,
  getOrderCurrency,
} from '../utils/orderPricing';
import { addressLines, buyerName, isParcel, itemState, paymentText, shopNameOf, shopsOf, type PageOrder, type ShopShipping } from '../utils/orderProgress';
import { DeliveryStateSection } from './DeliveryCheckSection';
import { AddressCard, ButtonRow, ContactLine, InfoCard, ItemsCard, MoneyRows, OrderButton, OrderTitle, ProgressCard, type ItemView } from './OrderCards';
import { OrderStatusSheet, type StatusChange } from './OrderStatusSheet';
import { ShipmentButtons } from './ShipmentButtons';

function BuyerCard({ order, onContact }: { order: PageOrder; onContact: () => void }) {
  const { userInfo: info } = order;
  const phone = getAdminCustomerPhone(order);
  return (
    <InfoCard icon="person-outline" title="Buyer">
      <AppText variant="bodyMedium">{buyerName(info) || 'No name'}</AppText>
      {info?.email ? <ContactLine text={info.email} url={`mailto:${info.email}`} /> : null}
      {phone ? <ContactLine text={phone} url={`tel:${phone.replace(/[^\d+]/g, '')}`} /> : null}
      {phone && !completePhone(phone) ? (
        <AppText variant="caption" color="error">
          This number looks incomplete.
        </AppText>
      ) : null}
      <OrderButton label="Contact Buyer" onPress={onContact} />
    </InfoCard>
  );
}

/** What the buyer paid, in their currency, next to CAD. */
function PaymentCard({ order }: { order: PageOrder }) {
  const currency = getOrderCurrency(order).toUpperCase();
  const both = currency !== 'CAD';
  const totals = adminOrderCadTotals(order);
  const cells = (paid: number, cad: number) => [...(both ? [formatCodeMoney(paid, currency)] : []), formatCodeMoney(cad)];
  const itemsPaid = calculateOrderItemsSubTotal(order);
  const sellerItems = adminOrderSellerItemsText(order);
  // Each shop sends its own parcel. With one shop, the shipping row says it all.
  const shipping = order.shopShipping ?? [];
  const sellers = new Map(shopsOf(order).map((shop) => [shop.id, shop.seller]));
  const nameOf = ({ sellerId, carrier }: ShopShipping) => [shopNameOf(sellers.get(sellerId)) || 'Shop', carrier].filter(Boolean).join(' · ');
  return (
    <InfoCard icon="card-outline" title="Payment">
      <MoneyRows
        heads={both ? ['Buyer paid', 'In CAD'] : undefined}
        rows={[
          ['Items', ...cells(itemsPaid, totals.items)],
          ['Service fee', ...cells(calculateOrderServiceFees(order), totals.fees)],
          ['Shipping', ...cells(calculateOrderShippingTotal(order), totals.shipping)],
        ]}
        parts={shipping.length > 1 ? shipping.map((shop) => [nameOf(shop), ...cells(shop.amount, shop.cad)]) : []}
        total={cells(calculateOrderGrandTotal(order), totals.total)}
      />
      {/* Only when it isn't already the items row above. */}
      {sellerItems && sellerItems !== formatCodeMoney(itemsPaid, currency) ? (
        <AppText variant="bodySmall">Seller's price: {sellerItems}</AppText>
      ) : null}
    </InfoCard>
  );
}

/** What the buyer paid for this shop's delivery, and whether the shop gets it. */
function SaleShipping({ shipping: { carrier, inPayout, local } }: { shipping: ShopShipping }) {
  const free = !(local.amount > 0);
  return (
    <View style={styles.shipping}>
      <View style={styles.shippingRow}>
        <AppText variant="bodySmall" color="textPrimary" style={styles.shippingLabel}>
          Shipping{carrier ? ` (${carrier})` : ''}
        </AppText>
        <AppText variant="bodySmall" color="textPrimary">
          {free ? 'Free' : formatLocalMoney(local.amount, local.currency)}
        </AppText>
      </View>
      <AppText variant="bodySmall">
        {free
          ? 'The buyer paid no shipping.'
          : inPayout
            ? 'Paid by the buyer, included in your payout.'
            : 'Paid by the buyer for the delivery, not part of your payout.'}
      </AppText>
    </View>
  );
}

function SaleCard({ order, live }: { order: PageOrder; live: CartLineItem[] }) {
  const count = (lines: CartLineItem[]) => lines.reduce((sum, line) => sum + (Number(line.orderQuantiy) || 1), 0);
  const all = order.cart ?? [];
  const sold = { ...order, cart: live, filteredCart: live };
  return (
    <InfoCard icon="wallet-outline" title="Your Sale">
      <MoneyRows
        rows={[
          ['Items', String(count(live))],
          ...(live.length < all.length ? [['Cancelled or returned', String(count(all) - count(live))]] : []),
        ]}
        total={[live.length ? formatSellerOrderMoney(sold, calculateSellerOrderItemsSubTotal(sold)) : '—']}
      />
      <AppText variant="bodySmall">Your prices, before coupons, shipping and AFOMA's commission.</AppText>
      {order.shopShipping?.[0] ? <SaleShipping shipping={order.shopShipping[0]} /> : null}
    </InfoCard>
  );
}

interface ManageOrderProps {
  /** `cart` holds what this person sees: for a seller, their own items. */
  order: PageOrder;
  admin?: boolean;
  /** Read the order again. */
  onChanged: () => void;
  onContactBuyer: () => void;
  /** Under the title: a courier that wasn't booked. */
  notice?: ReactNode;
}

/** The seller's or the admin's view of one order. */
export function ManageOrder({ order, admin = false, onChanged, onContactBuyer, notice }: ManageOrderProps) {
  const [change, setChange] = useState<StatusChange | null>(null);
  const lines = order.cart ?? [];
  const parcels = lines.filter(isParcel);
  const shops = shopsOf(order);
  const next = nextStep(order, admin);
  const address = parcels.length ? addressLines(order.userInfo) : [];

  const shippingText = (id: string) => {
    const paid = admin ? order.shopShipping?.find((shop) => shop.sellerId === id) : undefined;
    if (!paid) return undefined;
    if (paid.amount > 0) return formatCodeMoney(paid.amount, paid.currency);
    return /free/i.test(paid.carrier) ? undefined : 'Free'; // "Free Delivery" says it already
  };
  const moneyOf = (line: CartLineItem): Pick<ItemView, 'unit' | 'total' | 'subTotal'> => {
    if (!admin) {
      return {
        unit: formatSellerOrderMoney(order, calculateSellerOrderLineUnitPrice(line, order)),
        total: formatSellerOrderMoney(order, calculateSellerOrderLineTotal(line, order)),
      };
    }
    const cad = adminOrderLineCad(line, order);
    const local = adminOrderLineSeller(line, order);
    return local
      ? {
          unit: formatCodeMoney(local.unit, local.currency),
          total: formatCodeMoney(local.total, local.currency),
          subTotal: formatCodeMoney(cad.total),
        }
      : { unit: formatCodeMoney(cad.unit), total: formatCodeMoney(cad.total) };
  };
  const viewOf = (line: CartLineItem): ItemView => {
    const file = isDownloadableLine(line) && getDownloadableProductUrl(line);
    const { sku, productName = 'Item' } = line.productData ?? {};
    return {
      ...moneyOf(line),
      facts: [sku && `SKU: ${sku}`, line.remark && `Buyer's note: ${line.remark}`],
      appointment: {
        viewer: admin ? 'admin' : 'seller',
        canSendLink: itemState(line, order).key !== 'cancelled',
        onMeetingLinkSent: onChanged,
      },
      // With one item, the buttons at the top say it all.
      action: file ? (
        <OrderButton label="Open File" onPress={() => void Linking.openURL(file).catch(() => undefined)} />
      ) : parcels.length > 1 && statusChoices(order, [line], admin).length ? (
        <OrderButton label="Update Status" accessibilityLabel={`Update Status: ${productName}`} onPress={() => setChange({ lines: [line] })} />
      ) : null,
    };
  };

  return (
    <>
      <OrderTitle
        order={order}
        facts={[admin && shops.length > 1 && `${shops.length} shops`, order.paymentStatus && paymentText(order, false)]}
      >
        <ButtonRow>
          {statusChoices(order, lines, admin).length ? (
            <OrderButton label="Update Status" kind={next ? 'quiet' : 'main'} onPress={() => setChange({ lines })} />
          ) : null}
          {next ? <OrderButton label={next.label} kind="main" onPress={() => setChange({ lines, value: next.value })} /> : null}
        </ButtonRow>
      </OrderTitle>
      {notice}
      <ProgressCard order={order} progress={manageProgress(order, admin)} />
      <DeliveryStateSection order={order} orderId={order._id ?? ''} onSettled={admin ? onChanged : undefined} />
      {shops.map((shop) => (
        <ItemsCard
          key={shop.id}
          title={admin ? shopNameOf(shop.seller) || 'Shop' : 'Items'}
          icon={admin ? 'storefront-outline' : 'cube-outline'}
          lines={shop.lines}
          order={order}
          viewOf={viewOf}
          shipping={shippingText(shop.id)}
        >
          <ShipmentButtons order={order} lines={shop.lines} admin={admin} onChanged={onChanged} />
        </ItemsCard>
      ))}
      <BuyerCard order={order} onContact={onContactBuyer} />
      {address.length ? <AddressCard lines={address} approximate={order.userInfo?.locationAccuracy === 'approximate'} /> : null}
      {admin ? <PaymentCard order={order} /> : <SaleCard order={order} live={liveLines(order)} />}
      <OrderStatusSheet change={change} order={order} admin={admin} onClose={() => setChange(null)} onChanged={onChanged} />
    </>
  );
}

const styles = StyleSheet.create({
  shipping: { gap: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  shippingRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  shippingLabel: { flex: 1 },
});
