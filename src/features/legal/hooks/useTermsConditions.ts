import { useCallback, useEffect, useState } from 'react';

import { ApiError, getErrorMessage } from '../../../services/api/errors';
import { getSettingsByType, parseSettingsHtmlContent } from '../../../services/api/settingsApi';
import {
  getTermsConditionsCache,
  setTermsConditionsCache,
} from '../../../services/cache/screenCache';

const TERMS_SETTINGS_TYPE = {
  buyer: 'buyer-terms-conditions',
  seller: 'terms-conditions',
  affiliate: 'affiliate-terms-conditions',
} as const;

export type TermsAudience = keyof typeof TERMS_SETTINGS_TYPE;

export function useTermsConditions(audience: TermsAudience) {
  const type = TERMS_SETTINGS_TYPE[audience];
  const initialCache = getTermsConditionsCache(type);
  const [htmlContent, setHtmlContent] = useState(initialCache ?? '');
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);

  const loadTerms = useCallback(async () => {
    const cached = getTermsConditionsCache(type);
    setError(null);
    if (!cached) {
      setIsLoading(true);
    }

    try {
      const response = await getSettingsByType(type);
      const rawContent = response.settings?.[0]?.content;
      const parsed = parseSettingsHtmlContent(rawContent);

      if (!parsed) {
        setHtmlContent('');
        setError('Terms & Conditions are not available right now.');
        return;
      }

      setHtmlContent(parsed);
      setTermsConditionsCache(type, parsed);
    } catch (err) {
      if (!getTermsConditionsCache(type)) {
        setHtmlContent('');
      }
      const notWritten = err instanceof ApiError && err.statusCode === 404;
      setError(notWritten ? "We're still preparing these terms." : getErrorMessage(err, 'Failed to load Terms & Conditions'));
    } finally {
      setIsLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void loadTerms();
  }, [loadTerms]);

  return {
    htmlContent,
    isLoading,
    error,
    reload: loadTerms,
  };
}
