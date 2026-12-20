import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import type { SellerBookingEvent } from '../../../services/api/serviceBookingApi';
import { formatSeats } from '../../../services/utils/serviceTypes';
import { shareSellerBookingsCsv } from '../utils/sellerBookingsCsv';

export interface SellerEventFilterProps {
  sellerId: string;
  events: SellerBookingEvent[];
  /** '' = all events. */
  selectedKey: string;
  onSelect: (key: string) => void;
}

const ALL_LABEL = 'All events and appointments';

const eventDetails = (event: SellerBookingEvent): string =>
  `${event.date ? `${event.date} · ${event.time}` : 'Appointments'} · ${
    event.places ? formatSeats(event.places) : '0 seats'
  } booked`;

/** Appointments tab: show one event's orders, and share its bookings as a CSV. */
export function SellerEventFilter({ sellerId, events, selectedKey, onSelect }: SellerEventFilterProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = events.find((event) => event.key === selectedKey);
  const confirmed = selected
    ? selected.confirmed
    : events.reduce((sum, event) => sum + event.confirmed, 0);

  const choose = (key: string) => {
    setError(null);
    onSelect(key);
    setOpen(false);
  };

  const download = async () => {
    setDownloading(true);
    setError(null);
    try {
      const name = selected ? [selected.name, selected.date].filter(Boolean).join(' ') : 'all bookings';
      await shareSellerBookingsCsv(sellerId, selected?.key ?? '', name);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not download the CSV. Please try again.'));
    } finally {
      setDownloading(false);
    }
  };

  const option = (key: string, title: string, details?: string) => (
    <Pressable
      key={key || 'all'}
      accessibilityRole="radio"
      accessibilityState={{ checked: key === selectedKey }}
      onPress={() => choose(key)}
      style={({ pressed }) => [
        styles.option,
        key === selectedKey && styles.optionSelected,
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="bodyMedium">{title}</AppText>
      {details ? (
        <AppText variant="bodySmall" color="textSecondary">
          {details}
        </AppText>
      ) : null}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Event: ${selected?.name ?? ALL_LABEL}. Change`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <View style={styles.fieldText}>
          <AppText variant="bodyMedium" numberOfLines={1}>
            {selected?.name ?? ALL_LABEL}
          </AppText>
          {selected ? (
            <AppText variant="caption" color="textSecondary">
              {eventDetails(selected)}
            </AppText>
          ) : null}
        </View>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>

      <AppButton
        label="Download CSV"
        variant="outline"
        loading={downloading}
        disabled={!confirmed}
        onPress={() => void download()}
      />
      <AppText variant="caption" color={error ? 'error' : 'textMuted'}>
        {error ??
          (confirmed
            ? `${confirmed} confirmed ${confirmed === 1 ? 'booking' : 'bookings'} in the file`
            : 'No confirmed bookings to download')}
      </AppText>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => setOpen(false)}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <AppText variant="h3">Choose an event</AppText>
          <ScrollView contentContainerStyle={styles.options}>
            {option('', ALL_LABEL)}
            {events.map((event) => option(event.key, event.name, eventDetails(event)))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.inputBackground,
  },
  fieldText: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '70%',
    padding: spacing.lg,
    gap: spacing.md,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
    backgroundColor: colors.background,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    padding: spacing.md,
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceMuted,
  },
});
