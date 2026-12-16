import { apiDelete, apiGet, apiPost, apiPut } from '../../../services/api/request';
import { privateApiFetchJson } from '../../../services/api/privateApiFetch';
import type { ServiceSlotsResponse, ServiceStaffMember } from '../types/service';

export interface ServiceAvailabilityRecord {
  _id?: string;
  seller?: string;
  timezone?: string;
  weeklyHours?: Array<{
    day: number;
    enabled?: boolean;
    start?: string;
    end?: string;
  }>;
  blockedDates?: Array<{ date: string; reason?: string }>;
  slotIntervalMinutes?: number;
  minLeadTimeHours?: number;
  maxAdvanceDays?: number;
}

function authHeaders(token: string) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function fetchBookableStaff(params: {
  sellerId: string;
  productId: string;
}): Promise<{ staff?: ServiceStaffMember[]; usesStaff?: boolean }> {
  return apiGet(
    '/services/staff',
    {
      params: {
        sellerId: params.sellerId,
        productId: params.productId,
      },
    },
    'Failed to load team members',
  );
}

export async function fetchServiceSlots(params: {
  sellerId: string;
  productId: string;
  staffId?: string;
  from?: string;
  to?: string;
  addOnIds?: string[];
  /** Hourly services: free times depend on the length. */
  hours?: number;
}): Promise<ServiceSlotsResponse> {
  const query: Record<string, string> = {
    sellerId: params.sellerId,
    productId: params.productId,
  };
  if (params.staffId) {
    query.staffId = params.staffId;
  }
  if (params.from) {
    query.from = params.from;
  }
  if (params.to) {
    query.to = params.to;
  }
  if (params.addOnIds?.length) {
    query.addOnIds = params.addOnIds.join(',');
  }
  if (params.hours) {
    query.hours = String(params.hours);
  }
  return apiGet('/services/slots', { params: query }, 'Failed to load appointment times');
}

export function normalizeStaffManageResponse(data: unknown): ServiceStaffMember[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === 'object' && Array.isArray((data as { staff?: unknown }).staff)) {
    return (data as { staff: ServiceStaffMember[] }).staff;
  }
  return [];
}

export async function fetchSellerAvailability(
  sellerId: string,
  token: string,
): Promise<ServiceAvailabilityRecord> {
  return apiGet(
    `/services/availability/${encodeURIComponent(sellerId)}`,
    authHeaders(token),
    'Failed to load shop hours',
  );
}

export async function updateSellerAvailability(
  sellerId: string,
  payload: Partial<ServiceAvailabilityRecord>,
  token: string,
): Promise<ServiceAvailabilityRecord> {
  return apiPut(
    `/services/availability/${encodeURIComponent(sellerId)}`,
    payload,
    authHeaders(token),
    'Failed to save shop hours',
  );
}

/** Timezones a shop can choose from, common ones first. */
export async function fetchTimezones(): Promise<Array<{ value: string; label: string }>> {
  const data = await apiGet<{ timezones: Array<{ value: string; label: string }> }>(
    '/services/timezones',
    undefined,
    'Failed to load timezones',
  );
  return data.timezones;
}

/** Only the shop's timezone; refused while customers have bookings ahead. */
export async function updateSellerTimezone(
  sellerId: string,
  timezone: string,
  token: string,
): Promise<ServiceAvailabilityRecord> {
  return apiPut(
    `/services/availability/${encodeURIComponent(sellerId)}/timezone`,
    { timezone },
    authHeaders(token),
    'Failed to save the timezone',
  );
}

export async function fetchSellerStaffManage(
  sellerId: string,
  token: string,
): Promise<{ staff: ServiceStaffMember[] }> {
  const data = await apiGet(
    `/services/staff/seller/${encodeURIComponent(sellerId)}/manage`,
    authHeaders(token),
    'Failed to load team',
  );
  return { staff: normalizeStaffManageResponse(data) };
}

export async function createServiceStaff(
  sellerId: string,
  payload: Record<string, unknown>,
  token: string,
): Promise<ServiceStaffMember> {
  return apiPost(
    `/services/staff/seller/${encodeURIComponent(sellerId)}`,
    payload,
    authHeaders(token),
    'Failed to add team member',
  );
}

export async function updateServiceStaff(
  sellerId: string,
  staffId: string,
  payload: Record<string, unknown>,
  token: string,
): Promise<ServiceStaffMember> {
  return apiPut(
    `/services/staff/seller/${encodeURIComponent(sellerId)}/${encodeURIComponent(staffId)}`,
    payload,
    authHeaders(token),
    'Failed to update team member',
  );
}

export async function deleteServiceStaff(
  sellerId: string,
  staffId: string,
  token: string,
): Promise<unknown> {
  return apiDelete(
    `/services/staff/seller/${encodeURIComponent(sellerId)}/${encodeURIComponent(staffId)}`,
    authHeaders(token),
    'Failed to remove team member',
  );
}

export async function fetchSellerBookings(
  sellerId: string,
  token: string,
  options: { status?: string; page?: number; limit?: number } = {},
): Promise<{ bookings?: unknown[]; pagination?: { hasMore?: boolean } }> {
  const params: Record<string, string> = {};
  if (options.status) {
    params.status = options.status;
  }
  if (options.page) {
    params.page = String(options.page);
  }
  if (options.limit) {
    params.limit = String(options.limit);
  }
  return apiGet(
    `/services/bookings/seller/${encodeURIComponent(sellerId)}`,
    { ...authHeaders(token), params },
    'Failed to load appointments',
  );
}

/** One training date, or a service's ordinary appointments together. */
export interface SellerBookingEvent {
  key: string;
  name: string;
  date: string | null;
  time: string | null;
  places: number;
  /** Confirmed bookings: the rows of its CSV. */
  confirmed: number;
}

/** The seller's events that have bookings, latest first. */
export async function fetchSellerBookingEvents(sellerId: string): Promise<SellerBookingEvent[]> {
  const data = await privateApiFetchJson<{ events?: SellerBookingEvent[] }>(
    `/services/bookings/seller/${encodeURIComponent(sellerId)}/events`,
    {},
    'Failed to load events',
  );
  return data.events ?? [];
}

/** Online services: send the meeting link to the customer, or to everyone booked on that date. */
export async function sendBookingMeetingLink(
  bookingRef: string,
  meetingLink: string,
  token: string,
): Promise<{ updated?: number; emailed?: number; meetingLink?: string }> {
  return apiPut(
    `/services/bookings/${encodeURIComponent(bookingRef)}/meeting-link`,
    { meetingLink },
    authHeaders(token),
    'Could not send the link',
  );
}

export async function releaseServiceBookingHold(
  ref: string,
  token: string,
  reason = 'Removed from cart',
): Promise<unknown> {
  return apiPost(
    `/services/bookings/ref/${encodeURIComponent(ref)}/release`,
    { reason },
    {
      headers: { Authorization: `Bearer ${token}` },
    },
    'Failed to release appointment hold',
  );
}
