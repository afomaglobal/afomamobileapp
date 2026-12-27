import { ApiError } from '../../../services/api/errors';

/** What saving a profile with another email needs: a code from the old mailbox and one from the new. */
export interface EmailChange {
  currentToken: string;
  currentCode: string;
  newToken: string;
  newCode: string;
}

export interface SentEmailCodes {
  currentEmail: string;
  email: string;
  currentToken: string;
  newToken: string;
}

export type Mailbox = 'current' | 'new';

/** The server saved nothing, because the email is another one and there were no codes. */
export const needsEmailCodes = (error: unknown): boolean =>
  error instanceof ApiError && error.data?.code === 'EMAIL_CODE_NEEDED';

/** The mailbox whose code was refused, or null when something else went wrong. */
export function refusedMailbox(error: unknown): Mailbox | null {
  const mailbox = error instanceof ApiError && error.data?.code === 'EMAIL_CODE_WRONG' ? error.data.mailbox : null;
  return mailbox === 'current' || mailbox === 'new' ? mailbox : null;
}

/** They closed the sheet: nothing was saved, and there is nothing to report. */
export class EmailChangeCancelled extends Error {}
