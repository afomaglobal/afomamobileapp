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
import { CLEARED_GEO, missesHouseNumber, type GeoFields } from '../../../utils/geoFields';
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
 * Country → one search box → address filled from the suggestion.
 * Manual entry stays available when Google has no match or is unavailable; the server then
 * finds the coordinates.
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
  // A pick changed so much that its map point is gone; the search box stays away while they type.
  const [edited, setEdited] = useState(false);
  const stateOptions = getStateSelectOptions(region.countryCode);
  const showAddress =
    picked ||
    manual ||
    edited ||
    Boolean(value.streetAddress || errors.streetAddress || errors.city || errors.state || errors.zip);

  const handleSelect = ({ postalCode, isArea, ...address }: PlaceAddress) => {
    setSearch('');
    setEdited(false);
    // A whole area was picked: the street is still to come.
    setManual(isArea || !hasPlacesApiKey());
    setGaps({ city: !address.city, state: !address.state });
    onSelectAddress({ ...address, zip: postalCode });
  };

  /** The form keeps or drops the coordinates (`setAddressField`); the search box stays away while they type. */
  const handleEdit = (field: 'streetAddress' | 'city', text: string) => {
    if (picked) setEdited(true);
    onChangeText(field, text);
  };

  const clearAddress = () => {
    setEdited(false);
    setManual(!hasPlacesApiKey());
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

      {hasPlacesApiKey() && !picked && !edited ? (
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

      {!showAddress && region.countryCode ? (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          hitSlop={8}
          onPress={() => setManual(true)}
        >
          <AppText variant="bodyMedium" color="textLink">
            Can't Find It? Enter Address Manually
          </AppText>
        </Pressable>
      ) : null}

      {showAddress ? (
        <>
          <AppInput
            tone={tone}
            label="Street address *"
            value={value.streetAddress}
            onChangeText={(text) => handleEdit('streetAddress', text)}
            error={errors.streetAddress}
            editable={!disabled}
            onFocus={onFieldFocus}
          />
          {missesHouseNumber(value.streetAddress) ? (
            <AppText variant="caption" color="textSecondary">
              Add your house or flat number so the driver can find you.
            </AppText>
          ) : null}
          <AppInput
            tone={tone}
            label="City *"
            value={value.city}
            onChangeText={(text) => handleEdit('city', text)}
            error={errors.city}
            autoCapitalize="words"
            editable={!disabled}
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
          ) : region.countryCode && !stateOptions.length ? (
            <AppInput
              tone={tone}
              label="State/Province *"
              value={value.state}
              onChangeText={(text) =>
                onChangeRegion({ ...region, state: text, stateCode: '' })
              }
              error={errors.state}
              editable={!disabled}
              onFocus={onFieldFocus}
            />
          ) : (
            <SelectField
              tone={tone}
              label="State/Province *"
              value={region.state}
              options={stateOptions}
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

      {picked || edited ? (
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
