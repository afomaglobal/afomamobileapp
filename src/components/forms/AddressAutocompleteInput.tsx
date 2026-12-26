import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '../../design-system';
import { parsePlaceToAddress, type PlaceAddress } from '../../services/google/parsePlaceToAddress';
import {
  createPlacesSessionToken,
  fetchPlaceDetails,
  fetchPlaceSuggestions,
  hasPlacesApiKey,
  type PlaceSuggestion,
} from '../../services/google/placesApi';
import { AppInput, type AppInputProps } from '../ui/AppInput';
import { AppText } from '../ui/AppText';

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 350;

export interface AddressAutocompleteInputProps extends AppInputProps {
  /** Limits suggestions to this country when one is already chosen. */
  countryCode?: string;
  onSelectAddress: (address: PlaceAddress) => void;
  /** Called when Google cannot be reached or rejects the request. */
  onUnavailable?: () => void;
}

/**
 * Street address field with Google Places suggestions. Without an API key (or if Google
 * fails) it behaves as a plain text input, so the address can always be typed by hand.
 */
export function AddressAutocompleteInput({
  countryCode,
  onSelectAddress,
  onUnavailable,
  onChangeText,
  onBlur,
  editable = true,
  ...inputProps
}: AddressAutocompleteInputProps) {
  // Only text the user typed is searched — never a prefilled or just-selected address.
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [status, setStatus] = useState('');
  const sessionToken = useRef(createPlacesSessionToken());
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(blurTimer.current), []);

  useEffect(() => {
    const input = query.trim();
    if (!hasPlacesApiKey() || input.length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setStatus('');
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus('Searching…');
      try {
        const results = await fetchPlaceSuggestions({
          input,
          countryCode,
          sessionToken: sessionToken.current,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setErrorMessage('');
          setStatus(results.length ? '' : 'No matching address found.');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.warn('[AFOMA Places]', err);
          setSuggestions([]);
          setStatus('');
          setErrorMessage('Address suggestions are unavailable. Type your address manually.');
          onUnavailable?.();
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [countryCode, query]);

  const close = () => {
    setQuery('');
    setSuggestions([]);
  };

  const handleSelect = async (suggestion: PlaceSuggestion) => {
    const token = sessionToken.current;
    sessionToken.current = createPlacesSessionToken();
    close();
    setStatus('Loading address…');

    try {
      onSelectAddress(
        parsePlaceToAddress(await fetchPlaceDetails(suggestion.placeId, token), suggestion.mainText),
      );
      setErrorMessage('');
    } catch (err) {
      console.warn('[AFOMA Places]', err);
      setErrorMessage('Could not load that address. Try another suggestion.');
      onUnavailable?.();
    } finally {
      setStatus('');
    }
  };

  return (
    <View style={styles.container}>
      <AppInput
        {...inputProps}
        editable={editable}
        autoCorrect={false}
        onChangeText={(text) => {
          clearTimeout(blurTimer.current);
          setQuery(text);
          onChangeText?.(text);
        }}
        onBlur={(event) => {
          // Delay so a tap on a suggestion registers before the list closes.
          blurTimer.current = setTimeout(close, 200);
          onBlur?.(event);
        }}
      />

      {editable && suggestions.length > 0 ? (
        <View style={styles.list}>
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion.placeId}
              accessibilityRole="button"
              onPress={() => void handleSelect(suggestion)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <AppText variant="bodyMedium">{suggestion.mainText}</AppText>
              {suggestion.secondaryText ? (
                <AppText variant="caption" color="textSecondary">
                  {suggestion.secondaryText}
                </AppText>
              ) : null}
            </Pressable>
          ))}
          <AppText variant="caption" color="textMuted" style={styles.attribution}>
            Powered by Google
          </AppText>
        </View>
      ) : null}

      {status ? (
        <AppText variant="caption" color="textSecondary">
          {status}
        </AppText>
      ) : null}

      {errorMessage ? (
        <AppText variant="caption" color="textSecondary">
          {errorMessage}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  list: {
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    borderRadius: radius.medium,
    backgroundColor: colors.surfaceWhite,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowPressed: {
    opacity: 0.6,
  },
  attribution: {
    textAlign: 'right',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
});
