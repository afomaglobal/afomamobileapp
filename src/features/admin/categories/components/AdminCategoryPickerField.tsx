import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, radius, spacing } from '../../../../design-system';
import type { AdminCategoryOption } from '../types/adminCategories';
import { AdminCategoryOptionList } from './AdminCategoryOptionList';

export interface AdminCategoryPickerFieldProps {
  label: string;
  placeholder: string;
  options: AdminCategoryOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  emptyMessage?: string;
}

/** Select field that opens a bottom sheet of categories. */
export function AdminCategoryPickerField({
  label,
  placeholder,
  options,
  value,
  onChange,
  error,
  disabled,
  emptyMessage,
}: AdminCategoryPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.wrap}>
      <AppText variant="bodyMedium" style={styles.label}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.field, error ? styles.fieldError : null, disabled && styles.fieldDisabled]}
      >
        <AppText
          variant="bodyMedium"
          color={selected ? 'textPrimary' : 'textMuted'}
          style={styles.value}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <AppText variant="bodySmall" color="error">
          {error}
        </AppText>
      ) : null}

      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        <View style={styles.sheetBody}>
          <AdminCategoryOptionList
            options={options}
            selectedValue={value}
            emptyMessage={emptyMessage}
            onSelect={(option) => {
              onChange(option.value);
              setOpen(false);
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  label: {
    fontWeight: '700',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    borderRadius: radius.medium,
    backgroundColor: colors.inputBackground,
  },
  fieldError: {
    borderColor: colors.error,
  },
  fieldDisabled: {
    opacity: 0.6,
  },
  value: {
    flex: 1,
  },
  sheetBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
});
