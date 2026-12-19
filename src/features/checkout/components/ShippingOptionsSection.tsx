import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { SellerShippingOptionsGroup } from '../hooks/useCheckoutShippingRates';
import { colors } from '../../../design-system';
import { Text } from '../../../components/ui/nativeText';

interface ShippingOptionsSectionProps {
  groups: SellerShippingOptionsGroup[];
  selectedOptionBySeller: Record<string, string>;
  onSelectOption: (sellerId: string, optionId: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Hide "Try again" when retrying can't help (seller doesn't deliver here). */
  canRetry?: boolean;
  canFetchRates: boolean;
  hasMultipleSellers: boolean;
}

export function ShippingOptionsSection({
  groups,
  selectedOptionBySeller,
  onSelectOption,
  isLoading,
  error,
  onRetry,
  canRetry = true,
  canFetchRates,
  hasMultipleSellers,
}: ShippingOptionsSectionProps) {
  if (!canFetchRates) {
    return (
      <Text style={styles.helperText}>
        Complete the shipping address to calculate shipping rates.
      </Text>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.helperText}>Calculating shipping rates...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateBox}>
        <Text style={styles.errorText}>{error}</Text>
        {canRetry ? (
          <Pressable style={styles.retryButton} onPress={onRetry}>
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (groups.length === 0) {
    return <Text style={styles.helperText}>No shipping options available.</Text>;
  }

  return (
    <View style={styles.optionsList}>
      {hasMultipleSellers ? (
        <Text style={styles.helperText}>
          All items ship to one address. Choose a carrier for each seller below.
        </Text>
      ) : null}
      {groups.map((group) => (
        <View key={group.sellerId} style={styles.groupWrap}>
          {hasMultipleSellers ? (
            <Text style={styles.groupTitle}>{group.sellerName}</Text>
          ) : null}
          {group.options.map((option) => {
            const isSelected = selectedOptionBySeller[group.sellerId] === option.id;

            return (
              <Pressable
                key={option.id}
                style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                onPress={() => onSelectOption(group.sellerId, option.id)}
              >
                <View style={styles.optionHeader}>
                  <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                    {isSelected ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  optionsList: {
    gap: 14,
  },
  groupWrap: {
    gap: 10,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  optionCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: colors.background,
    gap: 8,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceSecondary,
  },
  optionHeader: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.borderForm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  optionLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  helperText: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
  stateBox: {
    gap: 10,
    alignItems: 'flex-start',
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    lineHeight: 20,
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  retryButtonText: {
    color: colors.surfaceWhite,
    fontSize: 13,
    fontWeight: '600',
  },
});
