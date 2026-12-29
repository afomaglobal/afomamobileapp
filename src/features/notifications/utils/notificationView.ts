import type { BellNotification } from '../types';

export type NotificationKind = 'offer' | 'shop' | 'wishlist' | 'cart';

export interface NotificationView {
  /** For the small icon. */
  kind: NotificationKind;
  title: string;
  detail: string;
  /** Empty when there is nothing to open. */
  action: string;
}

const HINT = ' Send an offer to help close the sale.'; // the button says it
const WHOLE_UNITS = new Set(['NGN', 'UGX', 'RWF', 'XOF', 'XAF', 'JPY', 'KRW']);

/** Alerts for sellers about interested buyers; they lead to the seller's Offers screen. */
export function isSellerAlert(notification: BellNotification): boolean {
  return notification.type === 'wishlist_saved' || notification.type === 'cart_waiting';
}

function discountOf(coupon: { discountAmount?: number; couponType?: string; currency?: string }): string {
  if (coupon.couponType === 'percentage') {
    return `${coupon.discountAmount}%`;
  }
  const currency = String(coupon.currency || 'CAD').toUpperCase();
  const [units, cents] = Number(coupon.discountAmount || 0).toFixed(2).split('.');
  const amount = units.replace(/\B(?=(\d{3})+$)/g, ',');
  return `${currency} ${WHOLE_UNITS.has(currency) ? amount : `${amount}.${cents}`}`;
}

/** What the bell shows for a notification. The website has the same in lib/notifications.js. */
export function notificationView(notification: BellNotification): NotificationView {
  const name = (notification.product?.name ?? '').trim();
  const details = (notification.product?.offerDetails ?? '').trim();

  if (isSellerAlert(notification)) {
    return {
      kind: notification.type === 'cart_waiting' ? 'cart' : 'wishlist',
      title: details.replace(HINT, '') || name,
      detail: '',
      action: 'Send Offer',
    };
  }
  if (notification.type === 'new_products') {
    return { kind: 'shop', title: name, detail: details, action: (notification.productIds?.length ?? 0) > 1 ? 'Visit Shop' : 'View' };
  }
  const coupon =
    notification.couponId && typeof notification.couponId === 'object' && notification.couponId.couponCode
      ? notification.couponId
      : null;
  const [, savedDiscount, savedCode] = /^Flat (.+) - use code (\S+)$/.exec(details) ?? [];
  const discount = coupon ? discountOf(coupon) : savedDiscount;
  const code = coupon?.couponCode || savedCode;
  return {
    kind: 'offer',
    title: discount ? `${discount} off ${name || 'all products'}` : name || 'Special offer',
    detail: code ? `Use code ${code}` : details,
    action: notification.product?.id ? 'Add to Cart' : '',
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "now", "12m", "3h", "2d", and the date after a week. */
export function shortAge(date?: string, now = Date.now()): string {
  const then = new Date(date ?? '');
  const minutes = Math.floor((now - then.getTime()) / 60000);
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / 1440)}d`;
  return `${then.getDate()} ${MONTHS[then.getMonth()]}`;
}
