import { PhoneField, type PhoneFieldProps } from '../../../components/forms/PhoneField';
import { CountryFirstAddressFields } from './CountryFirstAddressFields';
import { StyleSheet, View } from 'react-native';

import { AppInput } from '../../../components/ui/AppInput';
import { spacing } from '../../../design-system';
import type {
  SavedAddressFormField,
  SavedAddressFormValues,
} from '../types/deliveryAddress';

interface SavedAddressFormProps {
  value: SavedAddressFormValues;
  errors?: Partial<Record<SavedAddressFormField, string>>;
  onChange: (field: SavedAddressFormField, nextValue: string) => void;
  onSelectAddress: (patch: Partial<SavedAddressFormValues>) => void;
  disabled?: boolean;
  tone?: 'default' | 'surface';
  hostedCountryStatePickers?: boolean;
  onOpenCountryPicker?: () => void;
  onOpenStatePicker?: () => void;
  onOpenCodePicker?: PhoneFieldProps['onOpenCodePicker'];
}

export function SavedAddressForm({
  value,
  errors = {},
  onChange,
  onSelectAddress,
  disabled = false,
  tone = 'default',
  hostedCountryStatePickers = false,
  onOpenCountryPicker,
  onOpenStatePicker,
  onOpenCodePicker,
}: SavedAddressFormProps) {
  return (
    <View style={styles.container}>
      <AppInput
        tone={tone}
        label="First name *"
        value={value.firstName}
        onChangeText={(text) => onChange('firstName', text)}
        error={errors.firstName}
        autoCapitalize="words"
        editable={!disabled}
      />
      <AppInput
        tone={tone}
        label="Last name *"
        value={value.lastName}
        onChangeText={(text) => onChange('lastName', text)}
        error={errors.lastName}
        autoCapitalize="words"
        editable={!disabled}
      />
      <CountryFirstAddressFields
        tone={tone}
        value={value}
        errors={errors}
        onChangeText={onChange}
        onChangeRegion={(selection) => {
          onChange('country', selection.country);
          onChange('state', selection.state);
          onChange('countryCode', selection.countryCode);
          onChange('stateCode', selection.stateCode);
        }}
        onSelectAddress={onSelectAddress}
        hostedPickers={hostedCountryStatePickers}
        onOpenCountryPicker={onOpenCountryPicker}
        onOpenStatePicker={onOpenStatePicker}
        disabled={disabled}
      />
      <PhoneField
        tone={tone}
        label="Phone number *"
        value={value.phone}
        onChange={(phone) => onChange('phone', phone)}
        country={value.countryCode || value.country}
        error={errors.phone}
        disabled={disabled}
        onOpenCodePicker={onOpenCodePicker}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
