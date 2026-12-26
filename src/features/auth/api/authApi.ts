import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import type { GoogleSignInResponse, RequestOtpResponse, VerifyOtpResponse } from '../types';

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

export async function signInWithGoogle(credential: string): Promise<GoogleSignInResponse> {
  try {
    const response = await apiClient.post<GoogleSignInResponse>('/users/google', { credential });
    return response.data;
  } catch (error) {
    throw toApiError(error, 'Google sign-in failed');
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
