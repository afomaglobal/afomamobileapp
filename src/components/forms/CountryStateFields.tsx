import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { spacing } from '../../design-system';
import {
  createCountryStateSelection,
  getCountrySelectOptions,
  getStateSelectOptions,
  resolveCountryStateSelection,
  type CountryStateSelection,
  type SelectOption,
} from '../../utils/regionOptions';
import { SelectField } from './SelectField';

export interface CountryStateFieldsProps {
  value: CountryStateSelection;
  onChange: (next: CountryStateSelection) => void;
  countryLabel?: string;
  stateLabel?: string;
  countryPlaceholder?: string;
  statePlaceholder?: string;
  countryError?: string;
  stateError?: string;
  disabled?: boolean;
  required?: boolean;
  /** When set, overrides whether state shows as required (defaults to `required`). */
  stateRequired?: boolean;
  tone?: 'default' | 'surface';
  style?: StyleProp<ViewStyle>;
  countryOptions?: SelectOption[];
  /** When false, only the country field is shown (e.g. seller sign-up). */
  showState?: boolean;
  /** Use sibling picker sheets when fields are inside another modal. */
  hostedPickers?: boolean;
  onOpenCountryPicker?: () => void;
  onOpenStatePicker?: () => void;
}

export function CountryStateFields({
  value,
  onChange,
  countryLabel = 'Country',
  stateLabel = 'State/Province',
  countryPlaceholder = 'Select country',
  statePlaceholder = 'Select state or province',
  countryError,
  stateError,
  disabled = false,
  required = false,
  stateRequired,
  tone = 'default',
  style,
  countryOptions,
  showState = true,
  hostedPickers = false,
  onOpenCountryPicker,
  onOpenStatePicker,
}: CountryStateFieldsProps) {
  const normalizedValue = useMemo(
    () => resolveCountryStateSelection(value),
    [value.country, value.state, value.countryCode, value.stateCode],
  );

  const resolvedCountryOptions = useMemo(
    () => countryOptions ?? getCountrySelectOptions(),
    [countryOptions],
  );
  const stateOptions = useMemo(
    () => getStateSelectOptions(normalizedValue.countryCode),
    [normalizedValue.countryCode],
  );

  const stateReq = stateRequired ?? required;
  const countryFieldLabel = required ? `${countryLabel} *` : countryLabel;
  const stateFieldLabel = stateReq ? `${stateLabel} *` : stateLabel;

  const handleCountryChange = (countryName: string) => {
    onChange(createCountryStateSelection(countryName));
  };

  const handleStateChange = (stateName: string) => {
    onChange(
      createCountryStateSelection(normalizedValue.country, stateName, {
        countryCode: normalizedValue.countryCode,
      }),
    );
  };

  return (
    <View style={[styles.container, style]}>
      <SelectField
        label={countryFieldLabel}
        value={normalizedValue.country}
        options={resolvedCountryOptions}
        searchable
        searchPlaceholder="Search countries"
        onChange={handleCountryChange}
        placeholder={countryPlaceholder}
        error={countryError}
        disabled={disabled}
        tone={tone}
        modalTitle={countryLabel}
        hostedPicker={hostedPickers}
        onOpenPicker={onOpenCountryPicker}
      />
      {showState ? (
        <SelectField
          label={stateFieldLabel}
          value={normalizedValue.state}
          options={stateOptions}
          onChange={handleStateChange}
          placeholder={statePlaceholder}
          error={stateError}
          disabled={disabled || !normalizedValue.countryCode}
          tone={tone}
          modalTitle={stateLabel}
          hostedPicker={hostedPickers}
          onOpenPicker={onOpenStatePicker}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
