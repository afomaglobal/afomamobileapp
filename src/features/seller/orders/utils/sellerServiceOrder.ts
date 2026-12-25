import type { CartLineItem } from '../../../../services/types/cart';
import type { SellerOrderSummary } from '../types/sellerOrder';
import { getSellerOrderLineItems } from './sellerOrderMappers';

function cartLineIsServiceOrderLine(line: CartLineItem): boolean {
  const product = line.productData;
  if (!product) {
    return Boolean(line.bookingDetails?.bookingRef);
  }
  if (product.productType === 'Service') {
    return true;
  }
  const details = product.serviceDetails;
  if (details && typeof details === 'object') {
    if (details.durationMinutes != null || details.priceType) {
      return true;
    }
  }
  return Boolean(line.bookingDetails?.bookingRef);
}

/** The booked services on an order; it may also have products. */
export function getSellerServiceLines(order: SellerOrderSummary): CartLineItem[] {
  return getSellerOrderLineItems(order).filter(cartLineIsServiceOrderLine);
}
