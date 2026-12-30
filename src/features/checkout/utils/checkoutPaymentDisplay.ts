import type { PaymentMethodId } from '../components/PaymentMethodOption';
import type { PaymentMethodPickerItem } from '../components/PaymentMethodPicker';
import { formatProductPrice } from '../../products/utils/productDisplay';

export function countSelectablePaymentMethods(methods: PaymentMethodPickerItem[]): number {
  return methods.filter((method) => !method.disabled).length;
}

export function resolveSelectedPaymentMethodOption(
  methods: PaymentMethodPickerItem[],
  selectedMethod: PaymentMethodId,
): PaymentMethodPickerItem | undefined {
  const selected = methods.find((method) => method.id === selectedMethod);
  if (selected && !selected.disabled) {
    return selected;
  }
  return methods.find((method) => !method.disabled);
}

export function buildCheckoutPaymentFooterButtonLabel(options: {
  selected?: PaymentMethodPickerItem;
  currency: string;
  total: number | null | undefined;
  shippingPending?: boolean;
  continueLoading?: boolean;
  continueLoadingLabel?: string;
  payAtVenueBooking?: boolean;
}): string {
  const {
    currency,
    total,
    shippingPending = false,
    continueLoading = false,
    continueLoadingLabel,
    payAtVenueBooking = false,
  } = options;

  if (continueLoading) {
    return continueLoadingLabel ?? 'One moment…';
  }

  if (payAtVenueBooking) {
    return 'Confirm Booking';
  }

  const totalReady = total != null && !shippingPending;

  if (totalReady) {
    return `Pay ${formatProductPrice(total, currency)}`;
  }

  return 'Pay Now';
}
