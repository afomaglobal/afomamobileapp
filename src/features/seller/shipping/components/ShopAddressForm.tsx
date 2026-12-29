import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { State } from 'country-state-city';

import { SelectField } from '../../../../components/forms';
import { AddressAutocompleteInput } from '../../../../components/forms/AddressAutocompleteInput';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { spacing } from '../../../../design-system';
import { hasPlacesApiKey } from '../../../../services/google/placesApi';
import type { PlaceAddress } from '../../../../services/google/parsePlaceToAddress';
import { CLEARED_GEO, missesHouseNumber, pickGeoFields, setAddressField, type GeoFields } from '../../../../utils/geoFields';
import type { SellerProfile } from '../../types/sellerProfile';
import { locatePickupAddress, saveShopAddress } from '../api/sellerShippingApi';
import type { SellerDeliveryPickup } from '../types/sellerShipping';
import { pickupFromProfile } from '../utils/sellerDeliveryUtils';
import { PickupCityWarning } from './PickupCityWarning';
import { partStyles } from './SellerDeliveryParts';

type StateOption = { value: string; label: string };
type ShopAddress = GeoFields & Record<'streetAddress' | 'city' | 'ZipCode' | 'state' | 'stateCode', string>;

function addressOf(profile: SellerProfile | null, states: StateOption[]): ShopAddress {
  const state = states.find((s) => s.value === profile?.stateCode) ?? states.find((s) => s.label === profile?.state);
  return {
    streetAddress: profile?.streetAddress ?? '',
    city: profile?.city ?? '',
    ZipCode: profile?.ZipCode ?? '',
    state: profile?.state ?? '',
    stateCode: state?.value ?? '',
    ...pickGeoFields(profile),
  };
}

/**
 * The shop's address in the delivery setup: the same one as in My Account (web: ShopAddressForm.jsx).
 * `onSaved` gets the shop's new address and the pickup point for Seller Delivery: the street, or the middle of
 * the city, which the seller is told.
 */
export function useShopAddressForm({
  profile,
  countryCode,
  states,
  onSaved,
}: {
  profile: SellerProfile | null;
  countryCode: string;
  states: StateOption[];
  onSaved: (address: Partial<SellerProfile>, pickup: SellerDeliveryPickup | null) => void;
}) {
  const [address, setAddress] = useState<ShopAddress>(() => addressOf(profile, states));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setAddress(addressOf(profile, states));
    setBusy(false);
    setError(null);
  };
  const change = (key: 'streetAddress' | 'city' | 'ZipCode' | 'state', value: string) => {
    setError(null);
    setAddress((now) => setAddressField(now, key, value));
  };
  /** Saved with its full name, as My Account does; the list shows "Abuja FCT". */
  const chooseState = (stateCode: string) => {
    setError(null);
    const name = State.getStateByCodeAndCountry(stateCode, countryCode)?.name ?? '';
    setAddress((now) => ({ ...setAddressField(now, 'state', name), stateCode }));
  };
  const choosePlace = (place: PlaceAddress) => {
    if (place.latitude == null || place.longitude == null) {
      setError('Choose an address from the list so we can find it on the map.');
      return;
    }
    if (countryCode && place.countryCode && place.countryCode !== countryCode) {
      setError("That address is outside your shop's country.");
      return;
    }
    setError(null);
    setAddress({
      streetAddress: place.streetAddress,
      city: place.city,
      ZipCode: place.postalCode,
      state: place.state,
      stateCode: place.stateCode,
      ...CLEARED_GEO,
      // A whole area: the street is still to come.
      ...(place.isArea ? {} : pickGeoFields(place)),
    });
  };

  const save = async () => {
    if (busy) return;
    const typed = { streetAddress: address.streetAddress.trim(), city: address.city.trim(), state: address.state.trim() };
    const ZipCode = address.ZipCode.trim();
    if (!typed.streetAddress) return setError('Enter your street address.');
    if (!typed.city) return setError('Enter your city or area.');
    if (!ZipCode) return setError('Enter your postal code.');
    if (!typed.state || (states.length && !address.stateCode)) return setError('Choose your state.');
    if (!profile?._id) return setError("We couldn't load your shop. Please close this and try again.");
    setError(null);
    setBusy(true);
    try {
      const point: GeoFields & Pick<SellerDeliveryPickup, 'locationAccuracy'> =
        address.latitude != null
          ? pickGeoFields(address)
          : { ...(await locatePickupAddress({ ...typed, country: profile.country ?? '', countryCode })), googlePlaceId: '' };
      const sent = {
        ...typed,
        ZipCode,
        stateCode: address.stateCode,
        // The middle of the city isn't the shop's place: the server keeps the shop without a point.
        ...(point.locationAccuracy === 'approximate' ? {} : pickGeoFields(point)),
      };
      const saved = await saveShopAddress(profile._id, sent);
      const shop = { ...sent, ...pickGeoFields(saved) };
      setBusy(false);
      onSaved(shop, pickupFromProfile({ ...profile, ...shop }, point));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "We couldn't save this address. Please try again.");
      setBusy(false);
    }
  };

  return { address, busy, error, reset, change, chooseState, choosePlace, save };
}

export function ShopAddressForm({
  form,
  countryCode,
  states,
}: {
  form: ReturnType<typeof useShopAddressForm>;
  countryCode: string;
  states: StateOption[];
}) {
  const [search, setSearch] = useState('');
  const { address, change, chooseState, choosePlace } = form;
  return (
    <View style={partStyles.stack}>
      {hasPlacesApiKey() ? (
        <AddressAutocompleteInput
          label="Search address"
          placeholder="Search to fill this in"
          countryCode={countryCode || undefined}
          value={search}
          onChangeText={setSearch}
          onSelectAddress={(place) => {
            setSearch('');
            choosePlace(place);
          }}
        />
      ) : null}
      <AppInput
        label="Street address"
        value={address.streetAddress}
        onChangeText={(text) => change('streetAddress', text)}
        autoComplete="street-address"
      />
      {missesHouseNumber(address.streetAddress) ? (
        <AppText variant="caption" color="textSecondary">
          Add your house or shop number so the driver can find you.
        </AppText>
      ) : null}
      <View style={styles.row}>
        <View style={styles.half}>
          <AppInput label="City or area" value={address.city} onChangeText={(text) => change('city', text)} autoCapitalize="words" />
        </View>
        <View style={styles.half}>
          <AppInput label="Postal code" value={address.ZipCode} onChangeText={(text) => change('ZipCode', text)} autoComplete="postal-code" />
        </View>
      </View>
      <PickupCityWarning city={address.city.trim()} countryCode={countryCode} />
      {states.length ? (
        <SelectField label="State" value={address.stateCode} options={states} onChange={chooseState} placeholder="Select state" searchable />
      ) : (
        <AppInput label="State" value={address.state} onChangeText={(text) => change('state', text)} autoCapitalize="words" />
      )}
      <AppText variant="caption" color="textSecondary">
        This is also the address in My Account.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1, minWidth: 0 },
});
