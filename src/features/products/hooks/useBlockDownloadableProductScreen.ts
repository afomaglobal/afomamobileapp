import { useEffect } from 'react';

import { alertDownloadableProductBlockedInApp } from '../utils/downloadableProductManagementPolicy';

type NavigationGoBack = { goBack: () => void };

/** Deep links may still open downloadable wizard routes; block and return. */
export function useBlockDownloadableProductScreen(navigation: NavigationGoBack): void {
  useEffect(() => {
    alertDownloadableProductBlockedInApp(() => navigation.goBack());
  }, [navigation]);
}