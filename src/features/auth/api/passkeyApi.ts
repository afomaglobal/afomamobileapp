import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '../utils/passkeys';
import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import type { VerifyOtpResponse } from '../types';

/** What the phone has to sign, and `token`, which goes back with the answer. */
export interface PasskeyRequest<Options> {
  options: Options;
  token: string;
}

export interface Passkey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string;
}

async function ask<T>(method: 'get' | 'post' | 'delete', path: string, body?: object): Promise<T> {
  try {
    const response = await apiClient.request<T>({ method, url: `/users/passkeys${path}`, data: body });
    return response.data;
  } catch (error) {
    throw toApiError(error, "That didn't work. Please try again.");
  }
}

export const askToSignIn = <Options>() => ask<PasskeyRequest<Options>>('post', '/sign-in/options', {});
export const signInWithAnswer = (response: AuthenticationResponseJSON, token: string) =>
  ask<VerifyOtpResponse>('post', '/sign-in', { response, token });

export const loadPasskeys = async () => (await ask<{ passkeys: Passkey[] }>('get', '')).passkeys;
export const askToAdd = <Options>() => ask<PasskeyRequest<Options>>('post', '/options', {});
export const saveAnswer = async (response: RegistrationResponseJSON, token: string, name: string) =>
  (await ask<{ passkeys: Passkey[] }>('post', '', { response, token, name })).passkeys;
export const removePasskey = async (id: string) => (await ask<{ passkeys: Passkey[] }>('delete', `/${id}`)).passkeys;
