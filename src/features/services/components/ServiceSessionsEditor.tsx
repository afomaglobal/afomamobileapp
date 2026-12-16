import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { DateField } from '../../../components/forms/DateField';
import { SelectField } from '../../../components/forms/SelectField';
import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getDateYearsFromNow, getTodayStartDate, parseDateInputValue } from '../../../utils/dateInput';
import type { EarlyBirdType, ServiceSessionDraft } from '../types/serviceProductForm';
import { createEmptySession } from '../utils/serviceTypeForm';
import { getWeeklyTimeOptions } from '../utils/weeklyHoursTimeOptions';

const TIME_OPTIONS = getWeeklyTimeOptions();

export interface ServiceSessionsEditorProps {
  sessions: ServiceSessionDraft[];
  listingCurrency: string;
  onChange: (sessions: ServiceSessionDraft[]) => void;
  error?: string;
}

type EarlyBirdDraft = ServiceSessionDraft['earlyBird'];

/** A lower price for the first seats, up to a day, or both. */
function EarlyBirdFields({
  offer,
  currency,
  lastDay,
  onChange,
}: {
  offer: EarlyBirdDraft;
  currency: string;
  lastDay: string;
  onChange: (offer: EarlyBirdDraft) => void;
}) {
  return (
    <View style={styles.earlyBird}>
      <View style={styles.rowHeader}>
        <AppText variant="body">Early bird discount</AppText>
        <Switch
          accessibilityLabel="Early bird discount"
          value={Boolean(offer)}
          onValueChange={(on) => onChange(on ? { type: 'percent', value: '', seats: '', until: '' } : null)}
        />
      </View>
      {offer ? (
        <>
          <SelectField
            label="Discount type"
            value={offer.type}
            options={[
              { label: 'Percent', value: 'percent' },
              { label: 'Fixed', value: 'amount' },
            ]}
            onChange={(type) => onChange({ ...offer, type: type as EarlyBirdType, value: '' })}
          />
          <AppInput
            label={offer.type === 'amount' ? `Discount (${currency.toUpperCase()})` : 'Discount (%)'}
            value={offer.value}
            onChangeText={(text) => onChange({ ...offer, value: text.replace(/[^\d.]/g, '') })}
            keyboardType="decimal-pad"
            placeholder={offer.type === 'amount' ? '5000' : '20'}
          />
          <AppInput
            label="Seats at this price"
            value={offer.seats}
            onChangeText={(text) => onChange({ ...offer, seats: text.replace(/\D/g, '') })}
            keyboardType="number-pad"
            placeholder="All seats"
          />
          <DateField
            label="Last day"
            value={offer.until}
            onChange={(until) => onChange({ ...offer, until })}
            placeholder="No last day"
            minimumDate={getTodayStartDate()}
            maximumDate={parseDateInputValue(lastDay) ?? getDateYearsFromNow(3)}
          />
          {offer.until ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange({ ...offer, until: '' })}
              hitSlop={8}
            >
              <AppText variant="caption" color="error">
                Remove last day
              </AppText>
            </Pressable>
          ) : null}
          <AppText variant="caption" color="textMuted">
            Set a number of seats, a last day, or both. With both, it ends with whichever comes first.
            It replaces any discount on the service.
          </AppText>
        </>
      ) : null}
    </View>
  );
}

/** The set dates, each with its own times, number of seats and early bird price. */
export function ServiceSessionsEditor({
  sessions,
  listingCurrency,
  onChange,
  error,
}: ServiceSessionsEditorProps) {
  const updateRow = (index: number, patch: Partial<ServiceSessionDraft>) => {
    onChange(sessions.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="h3">Dates and seats</AppText>
      <AppText variant="bodySmall" color="textSecondary">
        Customers choose one of these dates and how many seats they need. Each date is booked and
        paid for on its own. Times are in the event timezone above.
      </AppText>

      {sessions.length === 0 ? (
        <AppText variant="bodySmall" color="textMuted">
          No dates yet.
        </AppText>
      ) : (
        sessions.map((row, index) => (
          <View key={row.clientId} style={styles.row}>
            <View style={styles.rowHeader}>
              <AppText variant="label">Date {index + 1}</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove date ${index + 1}`}
                onPress={() => onChange(sessions.filter((_, i) => i !== index))}
                hitSlop={8}
              >
                <AppText variant="caption" color="error">
                  Remove
                </AppText>
              </Pressable>
            </View>
            <DateField
              label="Day"
              value={row.date}
              onChange={(date) => updateRow(index, { date, endDate: '' })}
              placeholder="Choose a day"
              minimumDate={getTodayStartDate()}
              maximumDate={getDateYearsFromNow(3)}
            />
            <View style={styles.timeRow}>
              <SelectField
                label="Starts"
                value={row.start}
                options={TIME_OPTIONS}
                onChange={(start) => updateRow(index, { start })}
                containerStyle={styles.timeField}
                modalTitle={`Date ${index + 1} starts`}
              />
              <SelectField
                label="Ends"
                value={row.end}
                options={TIME_OPTIONS}
                onChange={(end) => updateRow(index, { end })}
                containerStyle={styles.timeField}
                modalTitle={`Date ${index + 1} ends`}
              />
            </View>
            <AppInput
              label="Seats"
              value={row.capacity}
              onChangeText={(text) => updateRow(index, { capacity: text.replace(/\D/g, '') })}
              keyboardType="number-pad"
              placeholder="10"
            />
            <EarlyBirdFields
              offer={row.earlyBird}
              currency={listingCurrency}
              lastDay={row.date}
              onChange={(earlyBird) => updateRow(index, { earlyBird })}
            />
          </View>
        ))
      )}

      {error ? (
        <AppText variant="caption" color="error">
          {error}
        </AppText>
      ) : null}
      <AppButton
        label="Add date"
        variant="outline"
        onPress={() => onChange([...sessions, createEmptySession(sessions[sessions.length - 1])])}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  row: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  earlyBird: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  timeField: {
    flex: 1,
    minWidth: 0,
  },
});
