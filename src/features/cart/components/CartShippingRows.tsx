import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { ShippingAddress } from '../../checkout/types/shippingAddress';
import type {
  CheckoutShippingOption,
  SellerShippingOptionsGroup,
} from '../../checkout/hooks/useCheckoutShippingRates';
import { getShippingMethodTitle } from '../../checkout/utils/formatShippingOption';
import { formatProductPrice } from '../../products/utils/productDisplay';
import { shippingChoices } from '../utils/shippingChoices';

interface CartShippingRowsProps {
  isLoading: boolean;
  isRefreshingRates?: boolean;
  error: string | null;
  shippingAddress: ShippingAddress;
  groups: SellerShippingOptionsGroup[];
  selectedOptions: CheckoutShippingOption[];
  currency: string;
  onChoose: (sellerId: string, optionId: string) => void;
  onRetry: () => void;
}

const daysOf = ({ option }: CheckoutShippingOption) => {
  const days = option.transit_time_days;
  return days ? `Arrives in about ${days} ${days === 1 ? 'day' : 'days'}` : '';
};

/** One shop's choices to pick from: the cheapest at first, the others below. */
function ShippingChoices({
  title,
  options,
  chosenId,
  currency,
  disabled,
  onChoose,
}: {
  title: string;
  options: CheckoutShippingOption[];
  chosenId: string;
  currency: string;
  disabled: boolean;
  onChoose: (optionId: string) => void;
}) {
  const [all, setAll] = useState(false);
  const { shown, hidden, cheapestId } = shippingChoices(options, chosenId, all);

  return (
    <View style={[styles.choices, disabled && styles.stale]}>
      <View style={styles.title}>
        <Ionicons name="car-outline" size={20} color={colors.primary} />
        <AppText variant="bodyMedium" style={styles.copy}>
          {title}
        </AppText>
      </View>
      <View style={styles.box} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {shown.map((choice, index) => {
          const chosen = choice.id === chosenId;
          const name = getShippingMethodTitle(choice.option);
          const days = daysOf(choice);
          const price = choice.rate <= 0 ? 'Free' : formatProductPrice(choice.rate, currency);
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen, disabled }}
              accessibilityLabel={[name, choice.id === cheapestId ? 'Cheapest' : '', days, price].filter(Boolean).join(', ')}
              disabled={disabled}
              onPress={() => {
                if (!chosen) onChoose(choice.id);
              }}
              style={[styles.choice, index > 0 && styles.divided, chosen && styles.chosen]}
            >
              <Ionicons
                name={chosen ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={chosen ? colors.primary : colors.textSecondary}
              />
              <View style={styles.copy}>
                <View style={styles.name}>
                  <AppText variant="bodyMedium" style={styles.nameText}>
                    {name}
                  </AppText>
                  {choice.id === cheapestId ? (
                    <View style={styles.tag}>
                      <AppText variant="caption" color="textPrimary">Cheapest</AppText>
                    </View>
                  ) : null}
                </View>
                {days ? (
                  <AppText variant="bodySmall" color="textSecondary">
                    {days}
                  </AppText>
                ) : null}
              </View>
              <AppText variant="bodyMedium">{price}</AppText>
            </Pressable>
          );
        })}
      </View>
      {hidden || all ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: all }}
          hitSlop={8}
          onPress={() => setAll(!all)}
          style={styles.more}
        >
          <AppText variant="bodyMedium" color="textLink">
            {all ? 'Show Less' : `Show ${hidden} More`}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** How each shop's items are sent: its choices to pick from, or one line when there is only one. */
export function CartShippingRows({
  isLoading,
  isRefreshingRates = false,
  error,
  shippingAddress,
  groups,
  selectedOptions,
  currency,
  onChoose,
  onRetry,
}: CartShippingRowsProps) {
  const isFetching = isLoading || isRefreshingRates;
  const destination = shippingAddress.city.trim() || shippingAddress.zip.trim();

  return (
    <View style={styles.section}>
      {isFetching ? (
        <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel="Getting shipping prices">
          <ActivityIndicator size="small" color={colors.primary} />
          <AppText variant="bodySmall" color="textSecondary" style={styles.copy}>
            {destination ? `Getting shipping prices for ${destination}…` : 'Getting shipping prices…'}
          </AppText>
        </View>
      ) : null}

      {error && !isFetching ? (
        <View style={styles.row}>
          <AppText variant="bodySmall" color="error" style={styles.copy}>
            {error}
          </AppText>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={onRetry}>
            <AppText variant="bodyMedium" color="textLink">
              Try Again
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {selectedOptions.map((selected) => {
        const { id, sellerId, sellerName, option, rate } = selected;
        const several = selectedOptions.length > 1;
        const options = groups.find((group) => group.sellerId === sellerId)?.options ?? [];
        if (options.length > 1) {
          return (
            <ShippingChoices
              key={sellerId}
              title={several ? `Choose Shipping: ${sellerName}` : 'Choose Shipping'}
              options={options}
              chosenId={id}
              currency={currency}
              disabled={isFetching}
              onChoose={(optionId) => onChoose(sellerId, optionId)}
            />
          );
        }
        const note = [several ? sellerName : '', daysOf(selected)].filter(Boolean).join(' · ');

        return (
          <View key={sellerId} style={[styles.row, isFetching && styles.stale]}>
            <Ionicons name="car-outline" size={20} color={colors.primary} />
            <View style={styles.copy}>
              <AppText variant="bodyMedium">{getShippingMethodTitle(option)}</AppText>
              {note ? (
                <AppText variant="bodySmall" color="textSecondary">
                  {note}
                </AppText>
              ) : null}
            </View>
            <AppText variant="bodyMedium">{rate <= 0 ? 'Free' : formatProductPrice(rate, currency)}</AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    paddingTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  choices: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  box: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.large,
    overflow: 'hidden',
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chosen: {
    backgroundColor: colors.primarySoft,
  },
  name: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  nameText: {
    flexShrink: 1,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
  },
  more: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  stale: {
    opacity: 0.5,
  },
});
