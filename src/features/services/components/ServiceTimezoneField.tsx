import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { SelectField } from '../../../components/forms';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import type { SelectOption } from '../../../utils/regionOptions';
import {
  fetchSellerAvailability,
  fetchTimezones,
  updateSellerTimezone,
} from '../api/serviceBookingApi';
import { timezoneLabel, viewerTimezone } from '../utils/serviceTypes';

/**
 * The shop's timezone, next to a service's dates and hours. One setting for the whole shop, saved
 * as soon as it is chosen.
 */
export function ServiceTimezoneField({
  sellerId,
  accessToken,
}: {
  sellerId: string | undefined;
  accessToken: string | undefined;
}) {
  const [timezone, setTimezone] = useState('');
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setTimezone('');
    setFailed(false);
    if (!sellerId || !accessToken) {
      return undefined;
    }
    let stale = false;
    Promise.all([fetchSellerAvailability(sellerId, accessToken), fetchTimezones()])
      .then(([shop, list]) => {
        if (!stale) {
          setOptions(list);
          setTimezone(shop.timezone || 'UTC');
        }
      })
      .catch(() => {
        if (!stale) {
          setFailed(true);
        }
      });
    return () => {
      stale = true;
    };
  }, [sellerId, accessToken]);

  if (!sellerId || !accessToken) {
    return null;
  }

  const choose = async (next: string) => {
    if (!next || next === timezone) {
      return;
    }
    setSaving(true);
    try {
      const shop = await updateSellerTimezone(sellerId, next, accessToken);
      setTimezone(shop.timezone || next);
    } catch (err) {
      Alert.alert('Timezone not changed', getErrorMessage(err, 'Could not save the timezone.'));
    } finally {
      setSaving(false);
    }
  };

  const shopTime = timezoneLabel(timezone);
  const deviceTime = timezoneLabel(viewerTimezone());

  return (
    <View style={styles.wrap}>
      <SelectField
        label="Shop timezone"
        value={timezone}
        options={options}
        onChange={(next) => void choose(next)}
        placeholder={failed ? 'Not available' : 'Loading…'}
        disabled={!timezone || saving}
        searchable
        searchPlaceholder="Search country or city"
      />
      {failed ? (
        <AppText variant="caption" color="error">
          Could not load your timezone. Please open this page again.
        </AppText>
      ) : null}
      {timezone ? (
        <AppText variant="caption" color="textMuted">
          {`Days and times you enter are ${shopTime}. This applies to all services in the shop and saves right away.`}
        </AppText>
      ) : null}
      {timezone && deviceTime && deviceTime !== shopTime ? (
        <AppText variant="caption">
          {`This phone is on ${deviceTime}. Enter times as ${shopTime}, not your phone's time.`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
});
