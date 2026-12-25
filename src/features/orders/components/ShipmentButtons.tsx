import { useState } from 'react';
import { Alert, Linking } from 'react-native';

import { getErrorMessage } from '../../../services/api/errors';
import { payAdminOrderShipment } from '../../admin/order-management/api/adminOrderShippingApi';
import {
  createPickupSchedule,
  generateShippingLabel,
  getFezLabelUrl,
  getShipmentDetails,
} from '../../seller/orders/api/sellerOrderShippingApi';
import { SellerPickupSheet } from '../../seller/orders/components/SellerPickupSheet';
import { openBase64Pdf, openHtmlShippingLabel, openRemotePdfUrl } from '../../seller/orders/utils/sellerOrderShippingDocuments';
import {
  emptyPickupFormValues,
  getFreightcomLabelUrl,
  pickupFormToDetails,
  validatePickupForm,
} from '../../seller/orders/utils/sellerOrderShippingMappers';
import { shipmentOf, type Shipment } from '../utils/orderManage';
import { itemState, type PageOrder, type ParcelLine } from '../utils/orderProgress';
import { ButtonRow, OrderButton } from './OrderCards';

const NOT_READY = "This label isn't ready yet. Please try again later.";

async function openLabel(order: PageOrder, { kind, line, lines, number }: Shipment) {
  if (kind === 'freightcom') {
    const url = getFreightcomLabelUrl((await getShipmentDetails(line.shipmentId ?? '')).shipment?.labels);
    if (!url) throw new Error(NOT_READY);
    await openRemotePdfUrl(url);
  } else if (kind === 'fez') {
    await Linking.openURL(await getFezLabelUrl(order._id ?? '', number));
  } else if (kind === 'afoma') {
    const html = await generateShippingLabel({ order_id: order._id ?? '', shipment: lines, userInfo: order.userInfo });
    await openHtmlShippingLabel(html, `AFOMAExpress-${order._id ?? 'label'}.pdf`);
  } else {
    const file = line.consignment?.[0]?.label;
    if (!file) throw new Error(NOT_READY);
    await openBase64Pdf(file, `label-${number}.pdf`);
  }
}

interface ShipmentButtonsProps {
  order: PageOrder;
  /** One shop's items. */
  lines: ParcelLine[];
  admin: boolean;
  onChanged: () => void;
}

/** Label, invoice and pickup of one shop's parcel. Admins also pay for it. Nothing without a booked parcel. */
export function ShipmentButtons({ order, lines, admin, onChanged }: ShipmentButtonsProps) {
  const [busy, setBusy] = useState('');
  const [pickup, setPickup] = useState(false);
  const [form, setForm] = useState(emptyPickupFormValues);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const shipment = shipmentOf(lines);
  // Nothing left to send.
  if (!shipment || lines.every((line) => itemState(line, order).key === 'cancelled')) return null;

  const run = async (name: string, failed: string, work: () => Promise<unknown>) => {
    setBusy(name);
    try {
      await work();
    } catch (error) {
      Alert.alert(failed, getErrorMessage(error, 'Please try again.'));
    } finally {
      setBusy('');
    }
  };
  const pay = () =>
    run('pay', 'Shipment Not Paid', async () => {
      const { message } = await payAdminOrderShipment({ id: shipment.payId, orderId: order._id ?? '' });
      Alert.alert('Shipment Paid', message);
      onChanged();
    });
  const schedule = async () => {
    const details = pickupFormToDetails(form);
    const problem = validatePickupForm(form);
    if (problem || !details) {
      setPickupError(problem);
      return;
    }
    setBusy('pickup');
    setPickupError(null);
    try {
      const { message } = await createPickupSchedule({
        shipment_data: {
          ...(shipment.kind === 'freightcom' ? { shipment_id: shipment.line.shipmentId } : {}),
          // DHL and eShipper read the parcel from here: only the items they carry.
          shipment: { ...order, cart: undefined, filteredCart: shipment.lines },
        },
        pickup_details: details,
      });
      setPickup(false);
      Alert.alert('Pickup Scheduled', message);
      onChanged();
    } catch (error) {
      setPickupError(getErrorMessage(error, "We couldn't schedule the pickup. Please check the details and try again."));
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <ButtonRow>
        <OrderButton
          label="Shipping Label"
          loading={busy === 'label'}
          disabled={Boolean(busy)}
          onPress={() => void run('label', 'Label Not Opened', () => openLabel(order, shipment))}
        />
        {shipment.invoice ? (
          <OrderButton
            label="Invoice"
            loading={busy === 'invoice'}
            disabled={Boolean(busy)}
            onPress={() =>
              void run('invoice', 'Invoice Not Opened', () =>
                openBase64Pdf(shipment.line.consignment?.[0]?.extra_label ?? '', `invoice-${shipment.number}.pdf`),
              )
            }
          />
        ) : null}
        {shipment.pickup && !admin ? (
          <OrderButton
            label="Schedule Pickup"
            disabled={Boolean(busy)}
            onPress={() => {
              setPickupError(null);
              setPickup(true);
            }}
          />
        ) : null}
        {admin && shipment.payId ? (
          <OrderButton
            label={shipment.paid ? 'Shipment Paid' : 'Pay Shipment'}
            loading={busy === 'pay'}
            disabled={Boolean(busy) || shipment.paid}
            onPress={() =>
              Alert.alert('Pay Shipment', "This pays the courier for this parcel from AFOMA's courier wallet.", [
                { text: 'Close', style: 'cancel' },
                { text: 'Pay Now', onPress: () => void pay() },
              ])
            }
          />
        ) : null}
      </ButtonRow>
      <SellerPickupSheet
        visible={pickup}
        values={form}
        isSubmitting={busy === 'pickup'}
        error={pickupError}
        onClose={() => busy !== 'pickup' && setPickup(false)}
        onChange={setForm}
        onSubmit={() => void schedule()}
      />
    </>
  );
}
