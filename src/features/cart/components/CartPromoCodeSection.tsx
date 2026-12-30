import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, fieldFocus, layout, radius, spacing } from '../../../design-system';
import { COUPON_CODE_MAX_LEN } from '../../../utils/couponCodeRules';
import { TextInput } from '../../../components/ui/nativeText';
import { useFieldFocus } from '../../../components/ui/useFieldFocus';

export interface CartPromoCodeSectionProps {
  onApply: (code: string) => Promise<void>;
  onRemove?: () => void | Promise<void>;
  isApplying?: boolean;
  appliedCode?: string;
  error?: string | null;
  message?: string | null;
}

export function CartPromoCodeSection({
  onApply,
  onRemove,
  isApplying = false,
  appliedCode,
  error,
  message,
}: CartPromoCodeSectionProps) {
  const { focused, focusProps } = useFieldFocus();
  const [promoCode, setPromoCode] = useState(appliedCode ?? '');

  useEffect(() => {
    setPromoCode(appliedCode ?? '');
  }, [appliedCode]);

  const handleApply = () => {
    if (promoCode.trim()) void onApply(promoCode);
  };

  const handleRemove = () => {
    if (onRemove) {
      void onRemove();
    }
  };

  const canApply = !isApplying && !appliedCode && Boolean(promoCode.trim());

  return (
    <View style={styles.section}>
      <AppText variant="bodyMedium">Discount Code</AppText>
      <View style={styles.inputRow}>
        <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
          <TextInput
            value={promoCode}
            onChangeText={setPromoCode}
            placeholder="Enter code"
            accessibilityLabel="Discount code"
            placeholderTextColor={colors.textSubtle}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!isApplying && !appliedCode}
            maxLength={COUPON_CODE_MAX_LEN}
            style={styles.input}
            {...focusProps}
            returnKeyType="done"
            onSubmitEditing={handleApply}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canApply }}
          disabled={!canApply}
          onPress={handleApply}
          style={({ pressed }) => [styles.applyButton, !canApply && styles.applyDisabled, pressed && styles.pressed]}
        >
          {isApplying ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <AppText variant="bodyMedium" color="textLink" style={styles.applyText}>
              Apply
            </AppText>
          )}
        </Pressable>
      </View>

      {appliedCode ? (
        <View style={styles.appliedRow}>
          <AppText variant="bodySmall" color="success" style={styles.appliedText}>
            Discount code applied: {appliedCode}
          </AppText>
          {onRemove ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove discount code"
              onPress={handleRemove}
              disabled={isApplying}
              style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
            >
              <AppText variant="bodySmall" color="textLink">
                Remove
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!appliedCode && message ? (
        <AppText variant="bodySmall" color="success">
          {message}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="bodySmall" color="error">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.minTouchTarget,
    borderRadius: radius.medium,
    backgroundColor: colors.inputBackground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
  },
  inputWrapFocused: fieldFocus,
  input: {
    flex: 1,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.textPrimary,
  },
  applyButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  applyDisabled: {
    opacity: 0.5,
  },
  applyText: {
    fontWeight: '600',
  },
  appliedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  appliedText: {
    flex: 1,
  },
  removeButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  pressed: {
    opacity: 0.85,
  },
});
