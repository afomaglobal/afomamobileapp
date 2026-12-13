import { useEffect } from 'react';

type NavigationGoBack = { goBack: () => void };

/** Digital products aren't offered in the app: close the screen without showing anything. */
export function useBlockDownloadableProductScreen(navigation: NavigationGoBack): void {
  useEffect(() => {
    navigation.goBack();
  }, [navigation]);
}
