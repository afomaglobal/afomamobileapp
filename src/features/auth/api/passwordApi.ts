import { apiClient } from '../../../services/api/client';
import { ApiError, toApiError } from '../../../services/api/errors';
import type { VerifyOtpUserPayload } from '../types';

interface PasswordAnswer {
  success?: boolean;
  status?: string;
  message?: string;
  user?: VerifyOtpUserPayload;
  email?: string;
  otpToken?: string;
  hasPassword?: boolean;
}

/** An emailed code: `otpToken` goes with it. */
export interface SentCode {
  email: string;
  otpToken: string;
}

export type PasswordSignInResult = { kind: 'signedIn'; user: VerifyOtpUserPayload } | ({ kind: 'confirmEmail' } & SentCode);

const FAILED = 'Something went wrong. Please try again.';

async function ask(method: 'get' | 'post' | 'put', path: string, data?: object): Promise<PasswordAnswer> {
  try {
    const response = await apiClient.request<PasswordAnswer>({ method, url: `/users/password${path}`, data });
    return response.data;
  } catch (error) {
    throw toApiError(error, FAILED);
  }
}

/** Some refusals come as a normal answer with success: false. */
const refused = (answer: PasswordAnswer) =>
  new ApiError(answer.message || FAILED, undefined, answer as Record<string, unknown>);

async function askSession(method: 'post' | 'put', path: string, data: object): Promise<VerifyOtpUserPayload> {
  const answer = await ask(method, path, data);
  if (!answer.success || !answer.user) {
    throw refused(answer);
  }
  return answer.user;
}

/** Why the server refused: PASSWORD_WRONG, PASSWORD_WEAK, PASSWORD_LOCKED, CODE_WRONG, CODE_EXPIRED, NO_ACCOUNT, ... */
export const refusal = (error: unknown): string => {
  const data = error instanceof ApiError ? error.data : undefined;
  return String(data?.status ?? data?.code ?? '');
};

export async function signInWithPassword(email: string, password: string): Promise<PasswordSignInResult> {
  const answer = await ask('post', '/sign-in', { email, password });
  if (answer.success && answer.user) {
    return { kind: 'signedIn', user: answer.user };
  }
  if (answer.status === 'PASSWORD_CONFIRM_EMAIL' && answer.otpToken) {
    return { kind: 'confirmEmail', email: answer.email || email, otpToken: answer.otpToken };
  }
  throw refused(answer);
}

/** Emails a code that sets a new (or first) password. */
export async function askPasswordCode(email: string): Promise<SentCode> {
  const answer = await ask('post', '/forgot', { email });
  if (!answer.success || !answer.otpToken) {
    throw refused(answer);
  }
  return { email: answer.email || email, otpToken: answer.otpToken };
}

/** These answer a new session: the server ends all others. */
export const setPasswordWithCode = (otp: string, otpToken: string, password: string) =>
  askSession('post', '/reset', { otp, otpToken, password });
export const changePassword = (currentPassword: string, password: string) =>
  askSession('put', '', { currentPassword, password });
export const removePassword = (currentPassword: string) => askSession('post', '/remove', { currentPassword });

export const hasPassword = async (): Promise<boolean> => Boolean((await ask('get', '')).hasPassword);
