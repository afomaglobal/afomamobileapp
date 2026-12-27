import { apiClient } from '../../../services/api/client';
import { toApiError } from '../../../services/api/errors';
import type { SentEmailCodes } from '../utils/emailChange';

/** Emails both codes. */
export async function sendEmailCodes(email: string): Promise<SentEmailCodes> {
  try {
    return (await apiClient.post<SentEmailCodes>('/users/email/codes', { email })).data;
  } catch (error) {
    throw toApiError(error, "We couldn't send your codes. Please try again.");
  }
}
