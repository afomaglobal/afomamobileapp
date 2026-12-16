import type { CartLineItem } from '../../../services/types/cart';
import type { EarlyBirdOffer, ServiceBookingDetails, ServiceDetails, ServiceEarlyBird } from '../types/service';
import { SERVICE_LOCATION_CUSTOMER_LABELS } from './serviceLocationOptions';

/**
 * Service types beyond one fixed-length appointment (same rules as web `lib/serviceTypes.js`):
 *  - hourly: the price is for one hour; the buyer chooses the hours (half hours allowed).
 *  - fixed dates: the buyer books seats on a date; the price is per seat.
 *  - online: the seller sends the meeting link after booking.
 */
type TypeFields = Pick<
  ServiceDetails,
  'durationMinutes' | 'priceType' | 'serviceLocation' | 'scheduleMode' | 'minHours' | 'maxHours' | 'sessions'
>;
type WithServiceDetails = { serviceDetails?: TypeFields } | null | undefined;

export const HOUR_STEP = 0.5;

export const isFixedDateService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.scheduleMode === 'fixed_dates';
export const isHourlyService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.priceType === 'hourly' && !isFixedDateService(service);
export const isOnlineService = (service: WithServiceDetails): boolean =>
  service?.serviceDetails?.serviceLocation === 'online';

const plural = (n: number, one: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;
export const formatSeats = (n: number | undefined): string => plural(Number(n) || 1, 'seat');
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

/** After the price: " / hour", " / seat" or nothing. */
export function servicePriceSuffix(service: WithServiceDetails): string {
  if (isFixedDateService(service)) {
    return ' / seat';
  }
  return isHourlyService(service) ? ' / hour' : '';
}

/** 90 as "1 hour 30 minutes"; over a day as "2 days". */
function formatMinutes(minutes: number): string {
  const n = Math.round(minutes);
  if (n > 24 * 60) {
    return plural(Math.ceil(n / (24 * 60)), 'day');
  }
  const hours = Math.floor(n / 60);
  return [hours ? plural(hours, 'hour') : '', n % 60 ? plural(n % 60, 'minute') : '']
    .filter(Boolean)
    .join(' ');
}

/** The length of the dates still to come (all of them when none are): one length, or a range. */
function sessionsLength(service: WithServiceDetails): string {
  const all = service?.serviceDetails?.sessions ?? [];
  const today = viewerDateTime(Date.now()).date;
  const coming = all.filter((s) => (s.endDate || s.date) >= today);
  const minutes = (coming.length ? coming : all)
    .map(
      (s) =>
        (Date.parse(`${s.endDate || s.date}T${s.end}:00Z`) - Date.parse(`${s.date}T${s.start}:00Z`)) /
        60000,
    )
    .filter((n) => n > 0);
  if (!minutes.length) {
    return '';
  }
  const [from, to] = [formatMinutes(Math.min(...minutes)), formatMinutes(Math.max(...minutes))];
  return from === to ? from : `${from} to ${to}`;
}

/** How long it takes, for cards (`short`) and the service page. */
export function serviceLengthLabel(
  service: WithServiceDetails,
  { short = false }: { short?: boolean } = {},
): string {
  if (isFixedDateService(service)) {
    return short ? 'Set dates' : sessionsLength(service);
  }
  if (isHourlyService(service)) {
    const { min, max } = hourLimits(service);
    if (short) {
      return 'By the hour';
    }
    return min === max ? formatHours(min) : `${formatHours(min)} to ${formatHours(max)}`;
  }
  const minutes = service?.serviceDetails?.durationMinutes;
  if (!minutes) {
    return '';
  }
  return short ? `${minutes} min` : formatMinutes(minutes);
}

/**
 * How many of these seats get the early bird price. The offer comes with the date from the server,
 * which checks it again at checkout.
 */
export function earlyBirdSeats(offer: EarlyBirdOffer | null | undefined, seats = 1): number {
  if (!offer || !(offer.factor < 1)) {
    return 0;
  }
  if (offer.endsAt && Date.parse(offer.endsAt) <= Date.now()) {
    return 0;
  }
  return Math.min(Number(seats) || 1, offer.seatsLeft ?? Infinity);
}

/** The full price of one seat (no add-ons) behind a line's average unit price. */
function earlyBirdFullPrice(line: CartLineItem, offer: EarlyBirdOffer): number {
  const seats = Number(line.orderQuantiy) || 1;
  const addOns = Number(line.bookingDetails?.addOnsAmount) || 0;
  const share = 1 - ((1 - offer.factor) * earlyBirdSeats(offer, seats)) / seats;
  return (Number(line.basePrice) - addOns) / share;
}

/** One unit in CAD after the line's quantity changes: early seats are cheaper, so the average moves. */
export function unitCadAtQuantity(line: CartLineItem, quantity: number): number {
  const offer = line.bookingDetails?.earlyBird;
  return offer
    ? serviceLineUnitCad(earlyBirdFullPrice(line, offer), line.bookingDetails, quantity)
    : (line.basePrice ?? 0);
}

/** Total of a line with early bird seats, each price rounded as the server does; null without any. */
export function earlyBirdLineTotal(line: CartLineItem, round: (cad: number) => number): number | null {
  const offer = line.bookingDetails?.earlyBird;
  const seats = Number(line.orderQuantiy) || 1;
  const early = earlyBirdSeats(offer, seats);
  if (!offer || !early || !(Number(line.basePrice) > 0)) {
    return null;
  }
  const addOns = Number(line.bookingDetails?.addOnsAmount) || 0;
  const price = earlyBirdFullPrice(line, offer);
  return round(price * offer.factor + addOns) * early + round(price + addOns) * (seats - early);
}

/**
 * "20% off the first 50 seats until Jan 3, 2027", or "NGN 5,000 off ...", for a date's saved early
 * bird price. A fixed amount is in the listing's `currency`.
 */
export function earlyBirdText(offer: ServiceEarlyBird | null | undefined, currency: string): string {
  if (!offer?.percent && !offer?.amount) {
    return '';
  }
  return [
    offer.amount
      ? `${currency.toUpperCase()} ${offer.amount.toLocaleString('en-US')} off`
      : `${offer.percent}% off`,
    offer.seats ? `the first ${formatSeats(offer.seats)}` : '',
    offer.until ? `until ${formatDay(offer.until)}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** "2027-01-03" as "Jan 3, 2027". */
export function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * One cart unit in CAD: the service price (x hours when hourly) plus its add-ons. When only some of
 * the seats are early bird, it is the average, so unit x quantity stays the line's total.
 */
export function serviceLineUnitCad(
  serviceUnitCad: number,
  bookingDetails: ServiceBookingDetails | null | undefined,
  quantity = 1,
): number {
  const hours = Number(bookingDetails?.hours);
  const addOns = Number(bookingDetails?.addOnsAmount);
  const offer = bookingDetails?.earlyBird;
  const share = offer ? 1 - ((1 - offer.factor) * earlyBirdSeats(offer, quantity)) / quantity : 1;
  return serviceUnitCad * (hours > 0 ? hours : 1) * share + (addOns > 0 ? addOns : 0);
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

export const viewerTimezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || '';

/** "Africa/Lagos" as "Lagos time". */
export function timezoneLabel(timezone: string | undefined): string {
  if (!timezone) {
    return '';
  }
  return timezone === 'UTC' ? 'UTC' : `${timezone.split('/').pop()?.replace(/_/g, ' ')} time`;
}

/**
 * The provider's own time for something shown on the buyer's clock: "10:00 Lagos time", with the day
 * when it differs. Empty when both clocks agree.
 */
export function providerTimeNote(
  shown: { date?: string; time?: string },
  provider: { date?: string; time?: string } | undefined,
  timezone: string | undefined,
): string {
  if (
    !provider?.time ||
    !timezone ||
    (shown.date === provider.date && shown.time === provider.time)
  ) {
    return '';
  }
  const day = shown.date === provider.date ? '' : `${provider.date} `;
  return `${day}${provider.time} ${timezoneLabel(timezone)}`;
}

/**
 * One line about a booking: when, with whom, hours, seats, where. The buyer sees an online
 * service in their own time, with the provider's beside it; everything else is in the provider's.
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
    const theirs = providerTimeNote(local, { date: b.displayDate, time: b.displayTime }, b.timezone);
    when = `${local.date} · ${local.time} your time${theirs ? ` (${theirs})` : ''}`;
  } else if (b.displayDate && b.displayTime) {
    const zone = timezoneLabel(b.timezone);
    when = `${b.displayDate} · ${b.displayTime}${zone ? ` (${zone})` : ''}`;
  }
  // Orders say what was paid; a cart line is worked out from the offer.
  const { pricing } = line as CartLineItem & { pricing?: { earlyBird?: { seats?: number } } };
  const early = pricing ? pricing.earlyBird?.seats : earlyBirdSeats(b.earlyBird, line.orderQuantiy);
  return [
    when,
    b.staffName,
    formatHours(b.hours),
    b.sessionId ? formatSeats(line.orderQuantiy) : '',
    early ? `early bird price on ${formatSeats(early)}` : '',
    b.serviceFulfillment === 'mobile'
      ? 'Home service'
      : b.serviceFulfillment && SERVICE_LOCATION_CUSTOMER_LABELS[b.serviceFulfillment],
  ]
    .filter(Boolean)
    .join(' · ');
}
