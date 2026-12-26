import { OTP_LENGTH } from '../../../constants/auth';
import { ApiError } from '../../../services/api/errors';

export function sanitizeOtpInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

/** Refused by the server, so it has to be typed again. After a lost connection or "wait a while" the same code can be sent again. */
export function isWrongCode(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  const { statusCode = 0 } = error; // none: it never reached the server
  return statusCode >= 400 && statusCode < 500 && statusCode !== 429;
}

export function isCompleteOtp(value: string): boolean {
  return sanitizeOtpInput(value).length === OTP_LENGTH;
}
