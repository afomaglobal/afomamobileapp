import { useCallback, useState, type ReactElement } from 'react';

import { EmailChangeCancelled, needsEmailCodes, type EmailChange } from '../utils/emailChange';
import { EmailCodesSheet } from '../components/EmailCodesSheet';

interface Asked {
  email: string;
  save: (emailChange: EmailChange) => Promise<void>;
  cancel: () => void;
}

/**
 * Saving a profile with another email: the server then wants a code from the old mailbox and one from the new.
 * `saveWithCodes(email, request)` answers what the request answers, or throws EmailChangeCancelled when they closed the sheet.
 * Render `emailCodesSheet` on the screen that saves.
 */
export function useEmailCodes(): {
  saveWithCodes: <T>(email: string, request: (emailChange?: EmailChange) => Promise<T>) => Promise<T>;
  emailCodesSheet: ReactElement | null;
} {
  const [asked, setAsked] = useState<Asked | null>(null);

  const saveWithCodes = useCallback(
    async <T,>(email: string, request: (emailChange?: EmailChange) => Promise<T>): Promise<T> => {
      try {
        return await request();
      } catch (error) {
        if (!needsEmailCodes(error)) {
          throw error;
        }
      }
      return new Promise<T>((resolve, reject) => {
        setAsked({
          email,
          save: async (emailChange) => {
            const answer = await request(emailChange);
            setAsked(null);
            resolve(answer);
          },
          cancel: () => {
            setAsked(null);
            reject(new EmailChangeCancelled());
          },
        });
      });
    },
    [],
  );

  return {
    saveWithCodes,
    emailCodesSheet: asked ? <EmailCodesSheet email={asked.email} onSave={asked.save} onClose={asked.cancel} /> : null,
  };
}
