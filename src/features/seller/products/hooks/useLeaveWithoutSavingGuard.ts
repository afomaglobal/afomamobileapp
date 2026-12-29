import { useCallback, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import type { NavigationProp, ParamListBase } from '@react-navigation/native';

/**
 * Asks before leaving a form with changes that are not saved. Gives back `allowLeave`, to call
 * just before moving on after a save (the form's own state may not have caught up yet).
 */
export function useLeaveWithoutSavingGuard(
  navigation: NavigationProp<ParamListBase>,
  dirty: boolean,
) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const allowedRef = useRef(false);

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (!dirtyRef.current || allowedRef.current) {
          return;
        }
        event.preventDefault();
        Alert.alert('Leave Without Saving?', 'Your changes are not saved yet.', [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Leave',
            style: 'destructive',
            onPress: () => {
              allowedRef.current = true;
              navigation.dispatch(event.data.action);
            },
          },
        ]);
      }),
    [navigation],
  );

  return useCallback(() => {
    allowedRef.current = true;
  }, []);
}
