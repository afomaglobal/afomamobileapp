import type { Product } from '../../../services/types/product';

export type ServicePriceType = 'fixed' | 'hourly' | 'from' | 'custom_quote';
export type ServiceLocationMode = 'at_salon' | 'mobile' | 'both' | 'online';
/** Where one booking takes place. */
export type ServiceFulfillment = 'at_salon' | 'mobile' | 'online';
export type ServiceScheduleMode = 'inherit' | 'custom' | 'fixed_dates';

/** A lower price for the first `seats` seats, up to the end of the `until` day, or both. */
export interface ServiceEarlyBird {
  /** One of the two: % off, or a fixed amount off in the listing's currency. */
  percent?: number;
  amount?: number;
  seats?: number | null;
  until?: string | null;
}

/** An early bird price that can be booked now. The early price is `factor` x the current one. */
export interface EarlyBirdOffer {
  percent: number;
  /** Set when the seller takes a fixed amount off. */
  amount?: number;
  factor: number;
  /** null = only the last day limits it. */
  seatsLeft: number | null;
  until: string | null;
  endsAt: string | null;
}

/** One set date. Days and times are in the service's timezone. */
export interface ServiceSession {
  _id?: string;
  date: string;
  endDate?: string;
  start: string;
  end: string;
  capacity: number;
  earlyBird?: ServiceEarlyBird | null;
}

export interface ServiceWeeklyHour {
  day: number;
  enabled?: boolean;
  start?: string;
  end?: string;
}

export interface ServiceAddOn {
  _id?: string;
  name?: string;
  description?: string;
  price?: number;
  extraMinutes?: number;
  active?: boolean;
  sortOrder?: number;
}

export interface ServiceDetails {
  durationMinutes?: number;
  bufferMinutes?: number;
  priceType?: ServicePriceType;
  serviceLocation?: ServiceLocationMode;
  acceptPayAtVenue?: boolean;
  acceptOnlinePayment?: boolean;
  staffIds?: string[];
  /** Hourly services: fewest and most hours one booking can have. */
  minHours?: number | null;
  maxAdvanceDays?: number | null;
  maxHours?: number | null;
  scheduleMode?: ServiceScheduleMode;
  /** Set dates only. Empty = the shop's. */
  timezone?: string | null;
  sessions?: ServiceSession[];
  customWeeklyHours?: ServiceWeeklyHour[];
  customBlockedDates?: Array<{ date?: string; reason?: string }>;
  addOns?: ServiceAddOn[];
}

export interface ServiceBookingAddOnSnapshot {
  _id?: string;
  name?: string;
  price?: number;
  extraMinutes?: number;
}

export interface ServiceBookingDetails {
  bookingRef?: string;
  holdExpiresAt?: string;
  startsAt?: string;
  endsAt?: string;
  timezone?: string;
  displayDate?: string;
  displayTime?: string;
  staffId?: string | null;
  staffName?: string | null;
  serviceFulfillment?: ServiceFulfillment | null;
  /** Hourly services. */
  hours?: number;
  /** Set dates: the chosen date; the line's quantity is the number of seats. */
  sessionId?: string;
  earlyBird?: EarlyBirdOffer;
  /** Online services: set once the seller has sent it. */
  meetingLink?: string;
  addOns?: ServiceBookingAddOnSnapshot[];
  baseServiceAmount?: number;
  addOnsAmount?: number;
  notes?: string;
}

export interface ServiceVertical {
  _id?: string;
  name?: string;
  slug?: string;
  description?: string;
}

export interface ServiceSubcategory {
  _id?: string;
  name?: string;
  slug?: string;
  parent?: string;
}

export interface ServiceVerticalDetailResponse {
  vertical?: ServiceVertical;
  subcategories?: ServiceSubcategory[];
}

export interface ServiceListingsPagination {
  hasMore?: boolean;
  page?: number;
  totalPages?: number;
  totalServices?: number;
}

export interface ServiceListingsResponse {
  services?: Product[];
  pagination?: ServiceListingsPagination;
}

export interface ServiceSlot {
  date: string;
  time: string;
  startsAt: string;
  endsAt?: string;
}

/** An upcoming date with the seats still free. */
export interface ServiceSessionSlot extends ServiceSlot {
  sessionId: string;
  endDate: string;
  endTime: string;
  endsAt: string;
  capacity: number;
  placesLeft: number;
  earlyBird?: EarlyBirdOffer | null;
}

export interface ServiceSlotsResponse {
  slots?: ServiceSlot[];
  sessions?: ServiceSessionSlot[];
  timezone?: string;
  usesStaff?: boolean;
}

export interface ServiceStaffMember {
  _id?: string;
  displayName?: string;
  title?: string;
  active?: boolean;
}

export interface ServiceSlotSelectionHold {
  startsAt: string;
  endsAt?: string;
  staffId?: string | null;
  serviceFulfillment?: ServiceFulfillment | null;
  hours?: number;
  sessionId?: string;
  places?: number;
  placesLeft?: number;
  earlyBird?: EarlyBirdOffer | null;
  selectedAddOns?: ServiceBookingAddOnSnapshot[];
  priceSnapshot?: {
    amount?: number;
    baseAmount?: number;
    addOnsAmount?: number;
    addOnExtraMinutes?: number;
    durationMinutes?: number;
    currency?: string;
  };
  bookingRef?: string;
  holdExpiresAt?: string;
  display?: {
    date?: string;
    time?: string;
    timezone?: string;
    staffName?: string;
  };
}
