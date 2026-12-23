import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, shadows, spacing } from '../../../design-system';
import { ApplePayMark } from './ApplePayMark';
import { PayPalMark } from './PayPalMark';
import type { PaymentMethodId } from './PaymentMethodOption';

export interface PaymentMethodPickerItem {
  id: PaymentMethodId;
  label: string;
  subtitle?: string;
  disabled?: boolean;
  /** When set, shows the official Apple Pay mark instead of a generic icon + text title (Guideline 4.9). */
  useApplePayMark?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  external?: boolean;
}

interface PaymentMethodPickerProps {
  methods: PaymentMethodPickerItem[];
  selectedMethod: PaymentMethodId;
  onSelectMethod: (id: PaymentMethodId) => void;
  introHint?: string;
  proceedHint?: string;
}

function PaymentMethodLeadingIcon({ method }: { method: PaymentMethodPickerItem }) {
  const muted = method.disabled;

  if (method.useApplePayMark) {
    return (
      <View style={[styles.iconWrap, muted && styles.iconWrapMuted]}>
        <ApplePayMark height={17} decorative />
      </View>
    );
  }

  if (method.id === 'paypal') {
    return (
      <View style={[styles.iconWrap, muted && styles.iconWrapMuted]}>
        <PayPalMark />
      </View>
    );
  }

  if (!method.icon) {
    return <View style={styles.iconSpacer} />;
  }

  return (
    <View style={[styles.iconWrap, muted && styles.iconWrapMuted]}>
      <Ionicons name={method.icon} size={22} color={muted ? colors.textMuted : colors.textPrimary} />
    </View>
  );
}

function PaymentMethodCard({
  method,
  selected,
  onSelect,
}: {
  method: PaymentMethodPickerItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const canSelect = !method.disabled;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={method.useApplePayMark ? 'Apple Pay' : method.label}
      accessibilityState={{ selected, disabled: method.disabled }}
      disabled={method.disabled}
      onPress={onSelect}
      style={({ pressed }) => [
        styles.methodCard,
        selected && canSelect && styles.methodCardSelected,
        method.disabled && styles.methodCardDisabled,
        pressed && canSelect && styles.pressed,
      ]}
    >
      <View style={styles.methodHeader}>
        <PaymentMethodLeadingIcon method={method} />

        <View style={styles.copy}>
          <AppText
            variant="bodyMedium"
            style={[styles.label, method.disabled && styles.labelMuted]}
            numberOfLines={2}
          >
            {method.label}
          </AppText>
          {method.subtitle ? (
            <AppText
              variant="caption"
              color={method.disabled ? 'textMuted' : 'textSecondary'}
              numberOfLines={2}
            >
              {method.subtitle}
            </AppText>
          ) : null}
        </View>

        <View style={styles.trailing}>
          {method.external ? (
            <Ionicons
              name="open-outline"
              size={16}
              color={colors.textMuted}
              style={styles.externalIcon}
            />
          ) : null}
          <View
            style={[
              styles.radioOuter,
              selected && canSelect && styles.radioOuterSelected,
              method.disabled && styles.radioOuterDisabled,
            ]}
          >
            {selected && canSelect ? <View style={styles.radioInner} /> : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export function PaymentMethodPicker({
  methods,
  selectedMethod,
  onSelectMethod,
  introHint,
  proceedHint,
}: PaymentMethodPickerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <AppText variant="bodyMedium" style={styles.title}>
          How would you like to pay?
        </AppText>
        {introHint ? (
          <AppText variant="bodySmall" color="textSecondary">
            {introHint}
          </AppText>
        ) : null}
      </View>

      <View style={styles.methodList}>
        {methods.map((method) => (
          <PaymentMethodCard
            key={method.id}
            method={method}
            selected={selectedMethod === method.id}
            onSelect={() => onSelectMethod(method.id)}
          />
        ))}
      </View>

      {proceedHint ? (
        <View style={styles.proceedHint}>
          <AppText variant="bodySmall" color="textSecondary">
            {proceedHint}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  proceedHint: {
    paddingTop: spacing.xs,
  },
  methodList: {
    gap: spacing.sm,
  },
  methodCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.large,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    padding: spacing.md,
    ...shadows.card,
  },
  methodCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  methodCardDisabled: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  iconWrap: {
    width: 64,
    height: 44,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconWrapMuted: {
    opacity: 0.7,
  },
  iconSpacer: {
    width: 64,
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
    justifyContent: 'center',
  },
  label: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  labelMuted: {
    color: colors.textMuted,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    flexShrink: 0,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderForm,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioOuterDisabled: {
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  externalIcon: {
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.88,
  },
});
