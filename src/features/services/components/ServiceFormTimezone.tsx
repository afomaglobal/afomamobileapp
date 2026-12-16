import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SelectField } from '../../../components/forms';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import type { SelectOption } from '../../../utils/regionOptions';
import { fetchSellerAvailability, fetchTimezones } from '../api/serviceBookingApi';
import { timezoneLabel } from '../utils/serviceTypes';
import { viewerTimezone } from '../utils/viewerTimezone';

/**
 * The timezone of the days and times in a service form. Set dates have their own, saved with the
 * service (it starts as the shop's). Appointments use the shop's, which is changed in its settings.
 */
export function ServiceFormTimezone({
  sellerId,
  accessToken,
  fixedDates,
  value,
  onChange,
}: {
  sellerId: string | undefined;
  accessToken: string | undefined;
  fixedDates: boolean;
  value: string;
  onChange: (timezone: string) => void;
}) {
  const [shopTimezone, setShopTimezone] = useState('');
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setShopTimezone('');
    setFailed(false);
    if (!sellerId || !accessToken) {
      return undefined;
    }
    let stale = false;
    Promise.all([fetchSellerAvailability(sellerId, accessToken), fetchTimezones()])
      .then(([shop, list]) => {
        if (!stale) {
          setOptions(list);
          setShopTimezone(shop.timezone || 'UTC');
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
  if (failed) {
    return (
      <AppText variant="caption" color="error">
        Could not load the timezone. Please open this page again.
      </AppText>
    );
  }
  if (!fixedDates) {
    return shopTimezone ? (
      <AppText variant="caption" color="textMuted">
        {`Appointment times are in the shop's timezone, ${timezoneLabel(shopTimezone)}. Change it in service settings.`}
      </AppText>
    ) : null;
  }

  const timezone = value || shopTimezone;
  const zone = timezoneLabel(timezone);
  const ownTime = timezoneLabel(viewerTimezone());
  return (
    <View style={styles.wrap}>
      <SelectField
        label="Event timezone"
        value={timezone}
        options={options}
        onChange={onChange}
        placeholder="Loading…"
        disabled={!options.length}
        searchable
        searchPlaceholder="Search country or city"
      />
      {timezone ? (
        <AppText variant="caption" color="textMuted">
          {`The dates below are in ${zone}. This is only for this service.`}
        </AppText>
      ) : null}
      {timezone && ownTime && ownTime !== zone ? (
        <AppText variant="caption">{`Your own time is ${ownTime}. Enter these as ${zone}.`}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
});
