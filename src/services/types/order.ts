import type { OrderCounts, OrderGroup } from '../../features/orders/utils/orderList';
import type { CartLineItem } from './cart';

/**
 * Order types from customer my-orders flows.
 * TODO: Verify full order document and line item schema.
 */
export type DeliveryProblemReason = 'not_received' | 'wrong_item' | 'damaged' | 'other';

/** Did a shipped product arrive? Set by the server. */
export interface OrderDelivery {
  productId: string;
  state: 'waiting' | 'received' | 'closed' | 'problem';
  dispatchedAt?: string;
  askAt?: string;
  askedAt?: string;
  closeAt?: string;
  endedAt?: string;
  by?: 'buyer' | 'courier' | 'admin' | 'system';
  problem?: { reason?: DeliveryProblemReason; message?: string };
}

/** Who set the status (buyer, seller, admin, courier or system), and when. */
export interface StatusChange {
  statusBy?: string;
  statusAt?: string;
}

export interface OrderSummary extends StatusChange {
  _id?: string;
  orderNumber?: string;
  status?: string;
  createdAt?: string;
  totalAmount?: number | string;
  subTotal?: number | string;
  /** CAD checkout total incl. fees (backend order_price). */
  order_price?: number | string;
  totalShippingRate?: number | string;
  currency?: string;
  conversionRate?: number | string;
  serviceFees?: number | string;
  /** Present on GET /orders/getOrders/ByUserId/{userId} list responses. */
  cart?: CartLineItem[];
  deliveries?: OrderDelivery[];
  /** With `summary`: which filter the order is under. */
  stage?: OrderGroup | null;
}

export interface CustomerOrdersListResponse {
  orders?: OrderSummary[];
  /** With `summary`: how many orders each filter has. */
  counts?: OrderCounts;
  totalOrders?: number;
  totalPages?: number;
}

export interface OrderUserInfo {
  userId?: string;
  firstName?: string;
  lastName?: string;
  fname?: string;
  lname?: string;
  email?: string;
  country?: string;
  countryCode?: string;
  state?: string;
  city?: string;
  streetAddress?: string;
  ZipCode?: string;
  zipcode?: string;
  /** "approximate": the server only found the city or state on the map. */
  locationAccuracy?: string;
}

export interface OrderBillingAddress {
  name?: {
    given_name?: string;
    surname?: string;
  };
  email_address?: string;
  address?: {
    country_code?: string;
  };
}

export interface OrderDetail extends OrderSummary {
  conversionRate?: number | string;
  serviceFees?: number | string;
  userInfo?: OrderUserInfo;
  billing_address?: OrderBillingAddress;
  shippingMethod?: string;
  shipmentId?: string;
  paymentMethod?: string;
  paymentStatus?: string;
}

/** Payload traced from web checkout POST /paypal/createorder. */
export interface CreateCheckoutOrderRequest {
  cart: unknown[];
  subTotal: number | string;
  userInfo: Record<string, unknown>;
  totalShippingRate: number | string;
  currency?: string;
  conversionRate?: number | string;
  coupon?: string;
  paymentMethod?: string;
  returnUrl?: string;
  cancelUrl?: string;
  return_url?: string;
  cancel_url?: string;
  client?: string;
  platform?: string;
  /** Korapay hosted checkout return URL (HTTPS storefront /redirect-page). */
  redirect_url?: string;
  /** Server-priced checkout: the quote this payment is for (amounts come from it). */
  quoteId?: string;
  /** PayPal: the currency the PayPal checkout is in (server uses it when PayPal supports it). */
  chargeCurrency?: string;
}

export interface CreateCheckoutOrderResponse {
  success?: boolean;
  message?: string;
  orderId?: string;
  _id?: string;
  Data?: {
    result?: {
      id?: string;
      links?: Array<{
        href?: string;
        rel?: string;
        method?: string;
      }>;
    };
  };
}

/** Payload traced from web checkout POST /paypal/captureorder. */
export interface CaptureCheckoutOrderRequest extends CreateCheckoutOrderRequest {
  orderId: string;
  paymentMethod: 'paypal' | string;
}

export interface CaptureCheckoutOrderResponse {
  success?: boolean;
  message?: string;
  /** Carrier / shipment API detail (FreightCom, DHL, etc.). */
  response?: string;
  error?: string;
  orderId?: string;
  orderNumber?: string;
  _id?: string;
  paymentId?: string;
  status?: string;
  Data?: Record<string, unknown>;
  payment?: Record<string, unknown>;
}
