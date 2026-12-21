import { StyleSheet, Switch, View } from 'react-native';

import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { spacing } from '../../../../design-system';
import {
  PACKAGE_SPEC_FIELDS,
  type PackageSpecField,
  type PackageSpecValues,
} from '../../../products/utils/variationPackageSpecs';
import { ProductShippingEstimateTrigger } from './ProductShippingEstimateTrigger';

export interface VariationPackageSpecChoiceProps {
  sameForAll: boolean;
  onChangeSameForAll: (value: boolean) => void;
  spec: PackageSpecValues;
  errors: Partial<Record<PackageSpecField, string>>;
  onChangeField: (field: PackageSpecField, value: string) => void;
  /** For the shipping estimate. */
  sellerId?: string;
  dispatchDays?: string;
}

/**
 * Variations step: "Same package specifications for all variations". On, one set of fields applies to
 * every variation; off, each variation row gets its own Package field.
 */
export function VariationPackageSpecChoice({
  sameForAll,
  onChangeSameForAll,
  spec,
  errors,
  onChangeField,
  sellerId,
  dispatchDays,
}: VariationPackageSpecChoiceProps) {
  return (
    <View style={styles.container}>
      <AppText variant="bodyMedium" style={styles.title}>
        Package Specifications
      </AppText>
      <View style={styles.switchRow}>
        <AppText variant="bodyMedium" style={styles.switchLabel}>
          Same package specifications for all variations
        </AppText>
        <Switch value={sameForAll} onValueChange={onChangeSameForAll} />
      </View>
      {sameForAll ? (
        <>
          {PACKAGE_SPEC_FIELDS.map(({ key, label }) => (
            <AppInput
              tone="surface"
              key={key}
              label={`${label} *`}
              value={spec[key]}
              onChangeText={(text) => onChangeField(key, text)}
              keyboardType="decimal-pad"
              error={errors[key]}
            />
          ))}
          <ProductShippingEstimateTrigger
            sellerId={sellerId}
            prefill={{ ...spec, dispatchDays: dispatchDays ?? '' }}
          />
        </>
      ) : (
        <AppText variant="bodySmall" color="textSecondary">
          Add the package weight, height, length and width of each variation with Package on its row.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  title: { fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { flex: 1, marginRight: spacing.md },
});
