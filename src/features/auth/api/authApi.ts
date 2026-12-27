import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import type { ProviderAccount, ProviderSignInResponse, RequestOtpResponse, VerifyOtpResponse } from '../types';

export async function requestOtp(email: string): Promise<RequestOtpResponse> {
  try {
    const response = await apiClient.post<RequestOtpResponse>('/users/login', {
      email: email.trim().toLowerCase(),
    });
    return response.data;
  } catch (error) {
    throw toApiError(error, 'Sign-in request failed');
  }
}

/** `email`: the AFOMA account to connect, when it has another address than the provider's. */
export async function signInWithProvider(
  { provider, credential, code }: ProviderAccount,
  email?: string,
): Promise<ProviderSignInResponse> {
  try {
    const path = provider === 'Apple' ? '/users/apple' : '/users/google';
    const response = await apiClient.post<ProviderSignInResponse>(path, { credential, code, email }, {
      timeout: 25000, // a lost connection must not leave them waiting for good
      timeoutErrorMessage: 'This is taking too long. Please try again.',
    });
    return response.data;
  } catch (error) {
    throw toApiError(error, `${provider} sign-in failed`);
  }
}

export async function verifyOtp(otp: string, otpToken: string): Promise<VerifyOtpResponse> {
  try {
    const response = await apiClient.post<VerifyOtpResponse & { token?: string }>('/users/verify-otp', {
      otp,
      otpToken,
    });
    const data = response.data;
    if (data.user && !data.user.accessToken) {
      const topLevelToken = typeof data.token === 'string' ? data.token.trim() : '';
      if (topLevelToken) {
        return { ...data, user: { ...data.user, accessToken: topLevelToken } };
      }
    }
    return data;
  } catch (error) {
    throw toApiError(error, 'Failed to verify OTP');
  }
}
