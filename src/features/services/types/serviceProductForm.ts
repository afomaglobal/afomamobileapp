import type { ServiceAddOnDraft } from '../utils/serviceAddOns';
import type { WeeklyHourRow } from '../components/WeeklyHoursEditor';
import type {
  ServiceLocationMode,
  ServicePriceType,
  ServiceScheduleMode,
  ServiceSession,
} from './service';

export type ServiceProductPriceType = ServicePriceType;
export type ServiceProductLocation = ServiceLocationMode;
export type ServiceProductScheduleMode = ServiceScheduleMode;

/** Percent off, or a fixed amount off in the listing's currency. */
export type EarlyBirdType = 'percent' | 'amount';

/** A set date while it is being edited. */
export interface ServiceSessionDraft extends Omit<ServiceSession, 'capacity' | 'earlyBird'> {
  clientId: string;
  capacity: string;
  earlyBird: { type: EarlyBirdType; value: string; seats: string; until: string } | null;
}

export interface ServiceProductFormValues {
  productName: string;
  description: string;
  categoryId: string;
  subCategoryId: string;
  price: string;
  currency: string;
  currencyPrice: string;
  addDiscount: boolean;
  /** Percent off the service price; add-ons stay at full price. */
  discountCode: string;
  durationMinutes: string;
  priceType: ServiceProductPriceType;
  /** Hourly: fewest and most hours per booking. */
  minHours: string;
  /** How many days ahead customers can book. '' = the standard 60 days. */
  maxAdvanceDays: string;
  maxHours: string;
  serviceLocation: ServiceProductLocation;
  acceptOnlinePayment: boolean;
  scheduleMode: ServiceProductScheduleMode;
  customWeeklyHours: WeeklyHourRow[];
  /** Set dates: the timezone they are in. '' = the shop's. */
  timezone: string;
  /** Set dates: each with its own times and seats. */
  sessions: ServiceSessionDraft[];
  staffIds: string[];
  serviceAddOns: ServiceAddOnDraft[];
  metaTitle: string;
  metaKeywords: string;
  metaDesc: string;
}

export function createEmptyServiceProductForm(): ServiceProductFormValues {
  return {
    productName: '',
    description: '',
    categoryId: '',
    subCategoryId: '',
    price: '',
    currency: 'ngn',
    currencyPrice: '',
    addDiscount: false,
    discountCode: '',
    durationMinutes: '60',
    priceType: 'fixed',
    minHours: '1',
    maxAdvanceDays: '',
    maxHours: '8',
    serviceLocation: 'at_salon',
    acceptOnlinePayment: false,
    scheduleMode: 'inherit',
    customWeeklyHours: [],
    timezone: '',
    sessions: [],
    staffIds: [],
    serviceAddOns: [],
    metaTitle: '',
    metaKeywords: '',
    metaDesc: '',
  };
}
