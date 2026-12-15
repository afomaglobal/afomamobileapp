import type { CartLineItem } from '../../../services/types/cart';
import type { ServiceBookingDetails, ServiceDetails } from '../types/service';
import { SERVICE_LOCATION_CUSTOMER_LABELS } from './serviceLocationOptions';

/**
 * Service types beyond one fixed-length appointment (same rules as web `lib/serviceTypes.js`):
 *  - hourly: the price is for one hour; the buyer chooses the hours (half hours allowed).
 *  - fixed dates (trainings, classes): the buyer books places on a date; the price is per place.
 *  - online: the seller sends the meeting link after booking.
 */
type TypeFields = Pick<
  ServiceDetails,
  'durationMinutes' | 'priceType' | 'serviceLocation' | 'scheduleMode' | 'minHours' | 'maxHours'
>;
type WithServiceDetails = { serviceDetails?: TypeFields } | null | undefined;

export const HOUR_STEP = 0.5;

export const isFixedDateService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.scheduleMode === 'fixed_dates';
export const isHourlyService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.priceType === 'hourly' && !isFixedDateService(service);
export const isOnlineService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.serviceLocation === 'online';

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
export const formatPlaces = (n: number | undefined): string => plural(Number(n) || 1, 'place');
export function formatHours(hours: number | undefined): string {
  const n = Number(hours);
  if (!(n > 0)) {
    return '';
  }
  return n === 0.5 ? '30 minutes' : plural(n, 'hour');
}

/** Fewest and most hours a buyer can book. */
export function hourLimits(service: WithServiceDetails): { min: number; max: number } {
  const details = service?.serviceDetails;
  const min = Number(details?.minHours) > 0 ? Number(details?.minHours) : 1;
  const max = Number(details?.maxHours) > 0 ? Number(details?.maxHours) : Math.max(min, 8);
  return { min, max: Math.max(min, max) };
}

/** After the price: " / hour", " / place" or nothing. */
export function servicePriceSuffix(service: WithServiceDetails): string {
  if (isFixedDateService(service)) {
    return ' / place';
  }
  return isHourlyService(service) ? ' / hour' : '';
}

/** How long it takes, for cards (`short`) and the service page. */
export function serviceLengthLabel(
  service: WithServiceDetails,
  { short = false }: { short?: boolean } = {},
): string {
  if (isFixedDateService(service)) {
    return short ? 'Set dates' : 'On set dates';
  }
  if (isHourlyService(service)) {
    const { min, max } = hourLimits(service);
    if (short) {
      return 'By the hour';
    }
    return min === max ? formatHours(min) : `${formatHours(min)} to ${formatHours(max)}`;
  }
  const minutes = service?.serviceDetails?.durationMinutes;
  return minutes ? `${minutes} min` : '';
}

/** One cart unit in CAD: the service price (x hours when hourly) plus its add-ons. */
export function serviceLineUnitCad(
  serviceUnitCad: number,
  bookingDetails: ServiceBookingDetails | null | undefined,
): number {
  const hours = Number(bookingDetails?.hours);
  const addOns = Number(bookingDetails?.addOnsAmount);
  return serviceUnitCad * (hours > 0 ? hours : 1) + (addOns > 0 ? addOns : 0);
}

/** "2027-01-20" + "10:00" on this phone's clock. */
export function viewerDateTime(when: string | number | undefined): { date: string; time: string } {
  const d = new Date(when ?? NaN);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/**
 * One line about a booking: when, with whom, hours, places, where. The buyer sees an online
 * service in their own time; everything else is in the provider's.
 */
export function formatServiceAppointmentSummary(
  line: CartLineItem,
  { buyer = true }: { buyer?: boolean } = {},
): string | undefined {
  const b = line.bookingDetails;
  if (!b?.startsAt && !b?.displayDate) {
    return undefined;
  }
  let when = b.startsAt ? new Date(b.startsAt).toLocaleString() : '';
  if (b.serviceFulfillment === 'online' && buyer && b.startsAt) {
    const local = viewerDateTime(b.startsAt);
    when = `${local.date} · ${local.time} (your time)`;
  } else if (b.displayDate && b.displayTime) {
    when = `${b.displayDate} · ${b.displayTime}`;
  }
  return [
    when,
    b.staffName,
    formatHours(b.hours),
    b.sessionId ? formatPlaces(line.orderQuantiy) : '',
    b.serviceFulfillment === 'mobile'
      ? 'Home service'
      : b.serviceFulfillment && SERVICE_LOCATION_CUSTOMER_LABELS[b.serviceFulfillment],
  ]
    .filter(Boolean)
    .join(' · ');
}
