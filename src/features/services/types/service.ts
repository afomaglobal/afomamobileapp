import type { Product } from '../../../services/types/product';

export type ServicePriceType = 'fixed' | 'hourly' | 'from' | 'custom_quote';
export type ServiceLocationMode = 'at_salon' | 'mobile' | 'both' | 'online';
/** Where one booking takes place. */
export type ServiceFulfillment = 'at_salon' | 'mobile' | 'online';
export type ServiceScheduleMode = 'inherit' | 'custom' | 'fixed_dates';

/** One date of a training or class. Days and times are in the shop's timezone. */
export interface ServiceSession {
  _id?: string;
  date: string;
  endDate?: string;
  start: string;
  end: string;
  capacity: number;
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
  /** Trainings: the chosen date; the line's quantity is the number of places. */
  sessionId?: string;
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

/** An upcoming training date with the places still free. */
export interface ServiceSessionSlot extends ServiceSlot {
  sessionId: string;
  endDate: string;
  endTime: string;
  endsAt: string;
  capacity: number;
  placesLeft: number;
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
