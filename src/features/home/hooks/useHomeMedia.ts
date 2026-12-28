import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { getHomeMedia } from '../../../services/api/settingsApi';
import { toHomeMedia, type HomeMedia } from '../utils/homeMedia';

/** Look for a changed banner when the last answer is older than this. */
const MAX_AGE_MS = 5 * 60 * 1000;

let lastMedia: HomeMedia | null = null;
let loadedAt = 0;

/**
 * Hero slides and promo banner the admin manages, as on the website. `media` is null only until the
 * first answer. When loading fails, what was shown stays; with nothing yet, the website's own slides.
 */
export function useHomeMedia() {
  const [media, setMedia] = useState(lastMedia);

  const load = useCallback(async () => {
    try {
      const next = toHomeMedia(await getHomeMedia());
      // Unchanged: keep the same object, so the carousel stays on its slide.
      if (JSON.stringify(next) !== JSON.stringify(lastMedia)) lastMedia = next;
      loadedAt = Date.now();
    } catch {
      lastMedia ??= toHomeMedia(null);
    }
    setMedia(lastMedia);
  }, []);

  const loadIfOld = useCallback(() => {
    if (Date.now() - loadedAt > MAX_AGE_MS) void load();
  }, [load]);

  useFocusEffect(loadIfOld);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadIfOld();
    });
    return () => subscription.remove();
  }, [loadIfOld]);

  return { media, retry: load };
}
