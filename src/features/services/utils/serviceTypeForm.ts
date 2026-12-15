import type { ServiceDetails } from '../types/service';
import type { ServiceProductFormValues, ServiceSessionDraft } from '../types/serviceProductForm';
import { formatHours, HOUR_STEP, hourLimits, viewerDateTime } from './serviceTypes';

/** Seller and admin service form: hourly prices and set dates (web `lib/serviceTypeForm.js`). */
const MAX_HOURS = 24;

export const SERVICE_PRICE_TYPE_OPTIONS = [
  { label: 'Fixed price', value: 'fixed' },
  { label: 'Per hour', value: 'hourly' },
  { label: 'From (starting at)', value: 'from' },
  { label: 'Custom quote', value: 'custom_quote' },
];

export const SERVICE_SCHEDULE_OPTIONS = [
  { label: 'Shop / team member hours', value: 'inherit' },
  { label: 'Custom hours for this service', value: 'custom' },
  { label: 'Set dates (training, class)', value: 'fixed_dates' },
];

/** How far ahead customers can book. '' = the shop's standard 60 days. */
const BOOKING_WINDOW_OPTIONS = [
  { label: '60 days (standard)', value: '' },
  { label: '1 week', value: '7' },
  { label: '2 weeks', value: '14' },
  { label: '30 days', value: '30' },
  { label: '90 days', value: '90' },
  { label: '6 months', value: '180' },
  { label: '1 year', value: '365' },
];

/** The choices, plus the saved number of days when it isn't one of them. */
export function bookingWindowOptions(saved: string) {
  return BOOKING_WINDOW_OPTIONS.some((o) => o.value === saved)
    ? BOOKING_WINDOW_OPTIONS
    : [...BOOKING_WINDOW_OPTIONS, { label: `${saved} days`, value: saved }];
}

export const HOUR_OPTIONS = Array.from({ length: MAX_HOURS / HOUR_STEP }, (_, i) => {
  const hours = (i + 1) * HOUR_STEP;
  return { label: formatHours(hours), value: String(hours) };
});

export function createEmptySession(previous?: ServiceSessionDraft): ServiceSessionDraft {
  return {
    clientId: `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    date: '',
    start: previous?.start ?? '10:00',
    end: previous?.end ?? '12:00',
    capacity: previous?.capacity || '10',
  };
}

export function serviceTypeFormValues(
  details: ServiceDetails | undefined,
): Pick<ServiceProductFormValues, 'minHours' | 'maxHours' | 'maxAdvanceDays' | 'sessions'> {
  const { min, max } = hourLimits({ serviceDetails: details });
  return {
    minHours: String(min),
    maxHours: String(max),
    maxAdvanceDays: details?.maxAdvanceDays ? String(details.maxAdvanceDays) : '',
    sessions: (details?.sessions ?? []).map((s) => ({
      ...s,
      clientId: String(s._id),
      capacity: String(s.capacity),
    })),
  };
}

/** What is wrong with the dates, or "" when they can be saved. */
export function sessionsError(sessions: ServiceSessionDraft[]): string {
  if (!sessions.length) {
    return 'Add at least one date.';
  }
  const today = viewerDateTime(Date.now()).date;
  for (const s of sessions) {
    if (!s.date) {
      return 'Choose the day for every date.';
    }
    if (!s._id && s.date < today) {
      return 'A date you added has already passed.';
    }
    if (`${s.endDate || s.date} ${s.end}` <= `${s.date} ${s.start}`) {
      return 'Every date must end after it starts.';
    }
    const places = Number(s.capacity);
    if (!Number.isInteger(places) || places < 1 || places > 1000) {
      return 'Places must be a whole number from 1 to 1000.';
    }
  }
  return '';
}

/** What the price is for, or "" for a price per appointment. */
export function servicePriceUnit(
  values: Pick<ServiceProductFormValues, 'scheduleMode' | 'priceType'>,
): string {
  if (values.scheduleMode === 'fixed_dates') {
    return 'one place';
  }
  return values.priceType === 'hourly' ? 'one hour' : '';
}

/**
 * The serviceDetails fields these choices fill. `sessions`, `minHours`, `maxHours` and
 * `maxAdvanceDays` are always sent: the server reads them being absent as an older app that
 * doesn't know them.
 */
export function serviceTypeForApi(values: ServiceProductFormValues) {
  const fixedDates = values.scheduleMode === 'fixed_dates';
  const hourly = !fixedDates && values.priceType === 'hourly';
  return {
    durationMinutes: hourly
      ? Number(values.minHours) * 60
      : Math.max(1, parseInt(values.durationMinutes, 10) || 60),
    priceType: fixedDates ? 'fixed' : values.priceType,
    minHours: hourly ? Number(values.minHours) : null,
    maxHours: hourly ? Number(values.maxHours) : null,
    maxAdvanceDays: fixedDates ? null : Number(values.maxAdvanceDays) || null,
    scheduleMode: values.scheduleMode,
    customWeeklyHours: values.scheduleMode === 'custom' ? values.customWeeklyHours : [],
    sessions: fixedDates
      ? values.sessions.map((s) => ({
          ...(s._id ? { _id: s._id } : {}),
          date: s.date,
          endDate: s.endDate || s.date,
          start: s.start,
          end: s.end,
          capacity: Number(s.capacity),
        }))
      : [],
    acceptOnlinePayment: values.serviceLocation === 'online' || values.acceptOnlinePayment,
  };
}
