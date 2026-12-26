import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import type {
  RegisterSellerResponse,
  SellerBillingCycle,
  SellerMembershipTierId,
} from '../../seller/membership/types/sellerMembership';

export interface RegisterBuyerPayload {
  firstName: string;
  lastName: string;
  email: string;
  password?: string;
  phone?: string;
  userRole: 'customer';
  referral_source?: string;
  social_media?: string;
  country?: string;
  state?: string;
  city?: string;
  ZipCode?: string;
  streetAddress?: string;
  countryCode?: string;
  stateCode?: string;
}

export interface RegisterAffiliatePayload {
  firstName: string;
  lastName: string;
  email: string;
  password?: string;
  /** Their WhatsApp number. */
  phone?: string;
  userRole: 'affiliate';
  country: string;
  countryCode?: string;
  referral_source?: string;
  social_media?: string;
  social_media_handle?: string;
}

export interface RegisterSellerPayload {
  enableProduct: false;
  firstName: string;
  lastName: string;
  email: string;
  password?: string;
  phone?: string;
  country: string;
  state?: string;
  city?: string;
  storeTitle?: string;
  ZipCode?: string;
  streetAddress?: string;
  userRole: 'seller';
  status: 'Approved';
  countryCode: string;
  stateCode?: string;
  referral_source?: string;
  /** The affiliate who invited them. */
  affiliateCode?: string;
  social_media?: string;
  social_media_handle?: string;
  membershipTier?: SellerMembershipTierId;
  billingCycle?: SellerBillingCycle;
}

export async function registerBuyer(payload: RegisterBuyerPayload): Promise<unknown> {
  try {
    const response = await apiClient.post('/users', payload);
    return response.data;
  } catch (error) {
    throw toApiError(error, 'Registration failed');
  }
}

/** POST /users — an affiliate application; an admin approves it before they can make coupons. */
export async function registerAffiliate(payload: RegisterAffiliatePayload): Promise<unknown> {
  try {
    const response = await apiClient.post('/users', payload);
    return response.data;
  } catch (error) {
    throw toApiError(error, 'Registration failed');
  }
}

export async function registerSeller(payload: RegisterSellerPayload): Promise<RegisterSellerResponse> {
  try {
    const response = await apiClient.post<RegisterSellerResponse>('/sellers', payload);
    return response.data;
  } catch (error) {
    throw toApiError(error, 'Seller registration failed');
  }
}
