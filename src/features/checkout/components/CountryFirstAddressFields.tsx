/** Mobile counterpart of web `components/address/CountryFirstGoogleAddressFields.jsx`. */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';

import { CountryStateFields, SelectField } from '../../../components/forms';
import { AddressAutocompleteInput } from '../../../components/forms/AddressAutocompleteInput';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import type { PlaceAddress } from '../../../services/google/parsePlaceToAddress';
import { hasPlacesApiKey } from '../../../services/google/placesApi';
import { CLEARED_GEO, type GeoFields } from '../../../utils/geoFields';
import {
  createCountryStateSelection,
  getStateSelectOptions,
  resolveCountryStateSelection,
  type CountryStateSelection,
} from '../../../utils/regionOptions';

export interface CountryFirstAddress extends GeoFields {
  streetAddress: string;
  city: string;
  state: string;
  stateCode?: string;
  country: string;
  countryCode?: string;
  zip: string;
}

type TextField = 'streetAddress' | 'city' | 'zip';

interface CountryFirstAddressFieldsProps {
  value: CountryFirstAddress;
  errors: Partial<Record<TextField | 'country' | 'state', string>>;
  onChangeText: (field: TextField, text: string) => void;
  onChangeRegion: (selection: CountryStateSelection) => void;
  /** Merges fields as-is, keeping the coordinates of the picked suggestion. */
  onSelectAddress: (patch: Partial<CountryFirstAddress>) => void;
  tone?: 'default' | 'surface';
  disabled?: boolean;
  hostedPickers?: boolean;
  onOpenCountryPicker?: () => void;
  onOpenStatePicker?: () => void;
  onFieldFocus?: TextInputProps['onFocus'];
}

/**
 * Country → one search box → address filled from the suggestion and locked.
 * Manual entry stays available when Google has no match or is unavailable.
 */
export function CountryFirstAddressFields({
  value,
  errors,
  onChangeText,
  onChangeRegion,
  onSelectAddress,
  tone = 'default',
  disabled = false,
  hostedPickers = false,
  onOpenCountryPicker,
  onOpenStatePicker,
  onFieldFocus,
}: CountryFirstAddressFieldsProps) {
  const [search, setSearch] = useState('');
  const [manual, setManual] = useState(!hasPlacesApiKey());
  // Parts Google left out of the picked suggestion, which the user still has to fill in.
  const [gaps, setGaps] = useState({ city: false, state: false });

  const region = resolveCountryStateSelection({
    country: value.country,
    state: value.state,
    countryCode: value.countryCode,
    stateCode: value.stateCode,
  });
  const picked = Boolean(value.googlePlaceId);
  const showAddress =
    picked ||
    manual ||
    Boolean(value.streetAddress || errors.streetAddress || errors.city || errors.state || errors.zip);

  const handleSelect = ({ postalCode, ...address }: PlaceAddress) => {
    setSearch('');
    setGaps({ city: !address.city, state: !address.state });
    onSelectAddress({ ...address, zip: postalCode });
  };

  const clearAddress = () => {
    onSelectAddress({
      ...CLEARED_GEO,
      streetAddress: '',
      city: '',
      state: '',
      stateCode: '',
      zip: '',
    });
  };

  return (
    <View style={styles.container}>
      <CountryStateFields
        tone={tone}
        required
        showState={false}
        value={region}
        onChange={onChangeRegion}
        countryError={errors.country}
        disabled={disabled}
        hostedPickers={hostedPickers}
        onOpenCountryPicker={onOpenCountryPicker}
      />

      {hasPlacesApiKey() && !picked ? (
        <AddressAutocompleteInput
          tone={tone}
          label="Search address"
          value={search}
          onChangeText={setSearch}
          countryCode={region.countryCode}
          onSelectAddress={handleSelect}
          onUnavailable={() => setManual(true)}
          placeholder={
            region.countryCode
              ? 'Start typing street, area, or landmark…'
              : 'Choose a country to enable address search'
          }
          editable={!disabled && Boolean(region.countryCode)}
          onFocus={onFieldFocus}
        />
      ) : null}

      {showAddress ? (
        <>
          <AppInput
            tone={tone}
            label="Street address *"
            value={value.streetAddress}
            onChangeText={(text) => onChangeText('streetAddress', text)}
            error={errors.streetAddress}
            editable={!disabled && !picked}
            onFocus={onFieldFocus}
          />
          <AppInput
            tone={tone}
            label="City *"
            value={value.city}
            onChangeText={(text) =>
              picked ? onSelectAddress({ city: text }) : onChangeText('city', text)
            }
            error={errors.city}
            autoCapitalize="words"
            editable={!disabled && (!picked || gaps.city)}
            onFocus={onFieldFocus}
          />
          {picked && !gaps.state ? (
            <AppInput
              tone={tone}
              label="State/Province *"
              value={value.state}
              error={errors.state}
              editable={false}
            />
          ) : (
            <SelectField
              tone={tone}
              label="State/Province *"
              value={region.state}
              options={getStateSelectOptions(region.countryCode)}
              onChange={(state) =>
                onChangeRegion(createCountryStateSelection(region.country, state, region))
              }
              placeholder="Select state or province"
              error={errors.state}
              disabled={disabled || !region.countryCode}
              hostedPicker={hostedPickers}
              onOpenPicker={onOpenStatePicker}
            />
          )}
          {/* Always editable: Google often has no postcode, especially in Nigeria. */}
          <AppInput
            tone={tone}
            label="ZIP / Postal code *"
            value={value.zip}
            onChangeText={(text) => onChangeText('zip', text)}
            error={errors.zip}
            autoCapitalize="characters"
            editable={!disabled}
            onFocus={onFieldFocus}
          />
        </>
      ) : null}

      {picked ? (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          hitSlop={8}
          onPress={clearAddress}
        >
          <AppText variant="bodyMedium" color="textLink">
            Change address
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
