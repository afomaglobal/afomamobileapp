import { Pressable, StyleSheet, View } from 'react-native';

import { DateField } from '../../../components/forms/DateField';
import { SelectField } from '../../../components/forms/SelectField';
import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getDateYearsFromNow, getTodayStartDate } from '../../../utils/dateInput';
import type { ServiceSessionDraft } from '../types/serviceProductForm';
import { createEmptySession } from '../utils/serviceTypeForm';
import { getWeeklyTimeOptions } from '../utils/weeklyHoursTimeOptions';

const TIME_OPTIONS = getWeeklyTimeOptions();

export interface ServiceSessionsEditorProps {
  sessions: ServiceSessionDraft[];
  onChange: (sessions: ServiceSessionDraft[]) => void;
  error?: string;
}

/** The dates of a training or class, each with its own times and number of places. */
export function ServiceSessionsEditor({ sessions, onChange, error }: ServiceSessionsEditorProps) {
  const updateRow = (index: number, patch: Partial<ServiceSessionDraft>) => {
    onChange(sessions.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="h3">Dates and places</AppText>
      <AppText variant="bodySmall" color="textSecondary">
        Customers choose one of these dates and how many places they need. Each date is booked and
        paid for on its own. Times are in your shop's timezone.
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
              label="Places"
              value={row.capacity}
              onChangeText={(text) => updateRow(index, { capacity: text.replace(/\D/g, '') })}
              keyboardType="number-pad"
              placeholder="10"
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
