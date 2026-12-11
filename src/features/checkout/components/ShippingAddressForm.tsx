import { CountryFirstAddressFields } from './CountryFirstAddressFields';
import {
  StyleSheet,
  View,
  type TextInputProps,
} from 'react-native';
import { AppInput } from '../../../components/ui/AppInput';
import { spacing } from '../../../design-system';
import type {
  ShippingAddress,
  ShippingAddressErrors,
  ShippingAddressField,
} from '../types/shippingAddress';

interface ShippingAddressFormProps {
  value: ShippingAddress;
  errors: ShippingAddressErrors;
  onChange: (field: ShippingAddressField, nextValue: string) => void;
  /** Applies every field from a picked suggestion, including coordinates. */
  onSelectAddress: (patch: Partial<ShippingAddress>) => void;
  tone?: 'default' | 'surface';
  hostedCountryStatePickers?: boolean;
  onOpenCountryPicker?: () => void;
  onOpenStatePicker?: () => void;
  onFieldFocus?: TextInputProps['onFocus'];
}

export function ShippingAddressForm({
  value,
  errors,
  onChange,
  onSelectAddress,
  tone = 'surface',
  hostedCountryStatePickers = false,
  onOpenCountryPicker,
  onOpenStatePicker,
  onFieldFocus,
}: ShippingAddressFormProps) {
  return (
    <View style={styles.container}>
      <AppInput
        tone={tone}
        label="Full Name *"
        value={value.name}
        onChangeText={(text) => onChange('name', text)}
        placeholder="Full name"
        autoCapitalize="words"
        autoCorrect={false}
        error={errors.name}
        onFocus={onFieldFocus}
      />

      <AppInput
        tone={tone}
        label="Email Address *"
        value={value.email}
        onChangeText={(text) => onChange('email', text)}
        placeholder="Email address"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={errors.email}
        onFocus={onFieldFocus}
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
        onFieldFocus={onFieldFocus}
      />

      <AppInput
        tone={tone}
        label="Phone Number *"
        value={value.phone}
        onChangeText={(text) => onChange('phone', text)}
        placeholder="Phone number"
        keyboardType="phone-pad"
        autoCorrect={false}
        error={errors.phone}
        onFocus={onFieldFocus}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
