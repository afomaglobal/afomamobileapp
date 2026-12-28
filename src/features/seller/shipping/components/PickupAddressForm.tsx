import { useState } from 'react';
import { View } from 'react-native';

import { SelectField } from '../../../../components/forms';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import type { SellerProfile } from '../../types/sellerProfile';
import { locatePickupAddress } from '../api/sellerShippingApi';
import type { SellerDeliveryPickup } from '../types/sellerShipping';
import { partStyles } from './SellerDeliveryParts';

export interface PickupAddressFormProps {
  countryCode: string;
  profile: SellerProfile | null;
  /** Fills the fields in. */
  start?: { streetAddress?: string; city?: string; state?: string; stateCode?: string } | null;
  states: { value: string; label: string }[];
  onPicked: (pickup: SellerDeliveryPickup) => void;
}

/**
 * The pickup address typed by hand, for places Google's search doesn't list (web: PickupAddressForm.jsx).
 * The server finds its point on the map: the street, or the middle of the city, which the seller is told.
 */
export function PickupAddressForm({ countryCode, profile, start, states, onPicked }: PickupAddressFormProps) {
  const [street, setStreet] = useState(start?.streetAddress ?? '');
  const [city, setCity] = useState(start?.city ?? '');
  // Without the shop's country there is no list of states: the state is typed.
  const [state, setState] = useState(() => {
    if (!states.length) return start?.state ?? '';
    return states.some((s) => s.value === start?.stateCode) ? start?.stateCode ?? '' : '';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const find = async () => {
    const picked = states.find((s) => s.value === state);
    const stateName = picked ? picked.label : state.trim();
    const typed = { streetAddress: street.trim(), city: city.trim(), state: stateName };
    if (!typed.streetAddress) return setError('Enter your street address.');
    if (!typed.city) return setError('Enter your city or area.');
    if (!typed.state) return setError('Choose your state.');
    setError('');
    setBusy(true);
    try {
      const point = await locatePickupAddress({ ...typed, country: profile?.country ?? '', countryCode });
      onPicked({
        address: [typed.streetAddress, typed.city, typed.state].join(', '),
        streetAddress: typed.streetAddress,
        city: typed.city,
        ...point,
        placeId: '',
        countryCode,
        stateCode: picked?.value ?? '',
      });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "We couldn't check this address. Please try again.");
      setBusy(false);
    }
  };

  return (
    <View style={partStyles.stack}>
      <AppInput label="Street address" value={street} onChangeText={setStreet} autoComplete="street-address" />
      <AppInput label="City or area" value={city} onChangeText={setCity} autoCapitalize="words" />
      {states.length ? (
        <SelectField label="State" value={state} options={states} onChange={setState} placeholder="Select state" searchable />
      ) : (
        <AppInput label="State" value={state} onChangeText={setState} autoCapitalize="words" />
      )}
      {error ? (
        <AppText variant="bodySmall" color="error" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <AppButton label={busy ? 'Checking...' : 'Use This Address'} disabled={busy} onPress={() => void find()} />
    </View>
  );
}
