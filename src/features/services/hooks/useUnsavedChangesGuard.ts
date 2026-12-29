import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';

/**
 * Asks before leaving a screen with changes that are not saved (web `UnsavedChanges`). `dirty` can
 * be a function, read when leaving, so a save just before navigating away is seen.
 */
export function useUnsavedChangesGuard(dirty: boolean | (() => boolean)) {
  const navigation = useNavigation();
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        const current = dirtyRef.current;
        if (!(typeof current === 'function' ? current() : current)) {
          return;
        }
        event.preventDefault();
        Alert.alert('Leave Without Saving?', 'Your changes are not saved yet.', [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Leave',
            style: 'destructive',
            onPress: () => navigation.dispatch(event.data.action),
          },
        ]);
      }),
    [navigation],
  );
}
