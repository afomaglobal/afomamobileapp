import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { State } from 'country-state-city';

import { AddressAutocompleteInput } from '../../../../components/forms/AddressAutocompleteInput';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import type { SellerProfile } from '../../types/sellerProfile';
import type {
  CoverageType,
  DistanceBand,
  DomesticPricingMethod,
  SellerDeliveryOptions,
} from '../types/sellerShipping';
import {
  AFOMA_STANDARD_RATE as STD,
  DEFAULT_INCLUDED_WEIGHT_KG,
  DOMESTIC_STEPS,
  afomaStandardFee,
  isAfomaStandard,
  INCLUDED_WEIGHT_OPTIONS_KG,
  defaultDomesticOptions,
  extraWeightSteps,
  finalizeDomesticOptions,
  formatAmount,
  hasPickupPoint,
  includedWeightKg,
  needsDistance,
  pickupFromProfile,
  validateDomesticStep,
  type DomesticStep,
} from '../utils/sellerDeliveryUtils';
import {
  CheckList,
  ChoiceCard,
  MoneyField,
  Notice,
  NumberField,
  RangeEditor,
  ReviewRow,
  SegmentedChoice,
  StepSheet,
  partStyles,
} from './SellerDeliveryParts';

const COVERAGE: { value: CoverageType; title: string; body: string; hint: string }[] = [
  {
    value: 'local',
    title: 'Local delivery',
    body: 'Deliver within a set distance from your pickup location.',
    hint: 'Example: within 5 km, 20 km or 50 km.',
  },
  {
    value: 'nationwide',
    title: 'Nationwide delivery',
    body: 'Deliver to customers anywhere in the country, subject to route availability.',
    hint: 'No maximum delivery radius needed.',
  },
  {
    value: 'selected',
    title: 'Selected states',
    body: 'Choose only the states you serve.',
    hint: "Buyers outside these states will be told you don't deliver to them.",
  },
];

type MethodChoice = { value: DomesticPricingMethod; title: string; body: string; badge?: string };

/** AFOMA's own rate: no prices to enter. Offered to naira stores, or to a seller already on it. */
const STANDARD_METHOD: MethodChoice = {
  value: 'afoma_standard',
  title: 'AFOMA standard rate',
  badge: 'Recommended',
  body: `NGN ${STD.perKm} per km of road distance, covering orders up to ${STD.includedKg} kg. Heavier or bulky orders add NGN ${STD.extraWeightFee} per ${STD.weightStepKg} kg for every ${STD.distanceStepKm} km. No prices to set.`,
};

const METHODS: MethodChoice[] = [
  {
    value: 'distance_bands',
    title: 'Distance bands',
    body: 'A different price for each distance range.',
  },
  { value: 'per_km', title: 'Price per kilometre', body: 'One price for every kilometre travelled.' },
  {
    value: 'base_plus_km',
    title: 'Base fee + price per kilometre',
    body: 'A starting fee plus an amount per kilometre.',
  },
  { value: 'flat', title: 'Flat-rate delivery', body: 'The same amount for every delivery within your coverage.' },
];

/** Older weight-only methods: still priced for sellers who saved them, no longer offered. */
const LEGACY_METHOD_LABEL: Partial<Record<DomesticPricingMethod, string>> = {
  weight_bands: 'By weight',
  base_plus_kg: 'Base fee + price per kg',
};

const WEIGHT_CHOICES = INCLUDED_WEIGHT_OPTIONS_KG.map((kg) => ({ value: String(kg), label: `${kg} kg` }));

const STEP_TITLE: Record<DomesticStep, string> = {
  coverage: 'Where do you deliver?',
  pickup: 'Confirm your pickup location',
  method: 'How do you charge for delivery?',
  rates: 'Set your delivery rates',
  review: 'Review Seller Delivery',
};

export interface SellerDeliverySheetProps {
  visible: boolean;
  currency: string;
  profile: SellerProfile | null;
  initialOptions: SellerDeliveryOptions | null;
  onClose: () => void;
  onSave: (options: SellerDeliveryOptions) => void;
}

export function SellerDeliverySheet({
  visible,
  currency,
  profile,
  initialOptions,
  onClose,
  onSave,
}: SellerDeliverySheetProps) {
  const [o, setO] = useState<SellerDeliveryOptions>(() => defaultDomesticOptions(profile));
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Set when the saved config uses an older weight-only method: the seller picks a new one.
  const [legacyMethod, setLegacyMethod] = useState<string | null>(null);
  // Web parity: the seller can search for a different pickup address right in this step.
  const [changingPickup, setChangingPickup] = useState(false);
  const [pickupQuery, setPickupQuery] = useState('');

  // Reset from the saved options each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    const base = defaultDomesticOptions(profile);
    const merged: SellerDeliveryOptions = { ...base, ...(initialOptions ?? {}) };
    if (!merged.pickup) merged.pickup = pickupFromProfile(profile);
    if (!merged.bands?.length) merged.bands = base.bands;
    for (const k of ['per_km', 'base_fee', 'flat', 'extra_weight_fee'] as const) {
      if (!merged[k]) merged[k] = { currencyPrice: '' };
    }
    merged.charge_basis = 'per_order';
    merged.included_weight_kg = includedWeightKg(merged);
    const legacy = LEGACY_METHOD_LABEL[merged.pricing_method as DomesticPricingMethod] ?? null;
    if (legacy) merged.pricing_method = undefined;
    setLegacyMethod(legacy);
    setO(merged);
    setStepIdx(0);
    setError(null);
    setChangingPickup(false);
    setPickupQuery('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const countryCode = (profile?.countryCode ?? o.pickup?.countryCode ?? '').toUpperCase();
  const states = useMemo(
    () =>
      (countryCode ? State.getStatesOfCountry(countryCode) : [])
        .map((s) => ({
          value: s.isoCode,
          // Display name only: options save the isoCode.
          label: s.countryCode === 'NG' && s.isoCode === 'FC' ? 'Abuja FCT' : s.name,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [countryCode],
  );
  const stateName = (code: string) => states.find((s) => s.value === code)?.label ?? code;

  const step = DOMESTIC_STEPS[stepIdx];
  // Nigerian sellers (even before they pick a store currency), naira stores, or a seller already on it.
  const offerStandard =
    countryCode === 'NG' || currency.toLowerCase() === 'ngn' || initialOptions?.pricing_method === 'afoma_standard';
  const methods = offerStandard ? [STANDARD_METHOD, ...METHODS] : METHODS;
  const standard = isAfomaStandard(o);
  const set = (patch: Partial<SellerDeliveryOptions>) => {
    setError(null);
    setO((prev) => ({ ...prev, ...patch }));
  };
  const toggleIn = (key: 'selected_states' | 'excluded_states', code: string) => {
    const list = o[key] ?? [];
    set({ [key]: list.includes(code) ? list.filter((c) => c !== code) : [...list, code] });
  };

  const next = () => {
    const msg = validateDomesticStep(step, o);
    if (msg) {
      setError(msg);
      return;
    }
    if (step === 'review') {
      onSave(finalizeDomesticOptions(o));
      onClose();
      return;
    }
    setError(null);
    setStepIdx((i) => i + 1);
  };
  const back = () => {
    setError(null);
    if (stepIdx === 0) onClose();
    else setStepIdx((i) => i - 1);
  };

  const includedKg = includedWeightKg(o);
  const extraFee = Number(o.extra_weight_fee?.currencyPrice) || 0;
  const exampleWeight = Math.round((includedKg + 0.8) * 10) / 10;
  const exampleSteps = extraWeightSteps(exampleWeight, includedKg);

  const bandsNoOpenEnd =
    o.pricing_method === 'distance_bands' &&
    o.coverage_type !== 'local' &&
    (o.bands?.length ?? 0) > 0 &&
    o.bands![o.bands!.length - 1].max_km != null;

  return (
    <StepSheet
      visible={visible}
      title={STEP_TITLE[step]}
      stepLabel={`Domestic Seller Delivery · Step ${stepIdx + 1} of ${DOMESTIC_STEPS.length}`}
      error={error}
      backLabel={stepIdx === 0 ? 'Cancel' : 'Back'}
      nextLabel={step === 'review' ? 'Save Seller Delivery' : 'Continue'}
      onBack={back}
      onNext={next}
      onClose={onClose}
    >
      {step === 'coverage' ? (
        <View style={partStyles.stack}>
          {COVERAGE.map((c) => (
            <ChoiceCard
              key={c.value}
              selected={o.coverage_type === c.value}
              title={c.title}
              body={c.body}
              hint={c.hint}
              onPress={() => set({ coverage_type: c.value })}
            />
          ))}
          {o.coverage_type === 'local' ? (
            <NumberField
              label="Delivery radius"
              value={o.local_radius_km == null ? '' : String(o.local_radius_km)}
              suffix="km"
              placeholder="20"
              onChange={(text) => set({ local_radius_km: text })}
            />
          ) : null}
          {o.coverage_type === 'selected' ? (
            states.length ? (
              <>
                <AppText variant="label">States you deliver to ({o.selected_states?.length ?? 0})</AppText>
                <CheckList
                  options={states}
                  selected={o.selected_states ?? []}
                  onToggle={(code) => toggleIn('selected_states', code)}
                  placeholder="Search states"
                />
              </>
            ) : (
              <Notice tone="warning">Add your store country in your profile to choose states.</Notice>
            )
          ) : null}
          {o.coverage_type === 'nationwide' && states.length ? (
            <>
              <AppText variant="label">States you don't deliver to (optional)</AppText>
              <CheckList
                options={states}
                selected={o.excluded_states ?? []}
                onToggle={(code) => toggleIn('excluded_states', code)}
                placeholder="Search states"
              />
            </>
          ) : null}
        </View>
      ) : null}

      {step === 'pickup' ? (
        <View style={partStyles.stack}>
          {hasPickupPoint(o) && !changingPickup ? (
            <Notice tone="info" title="Pickup location">
              <AppText variant="bodySmall" color="textPrimary">
                {o.pickup?.address || 'Saved location'}
              </AppText>
              <AppText variant="caption">
                Delivery distance is measured by road from here to the buyer's address.
              </AppText>
            </Notice>
          ) : null}
          {hasPickupPoint(o) && !changingPickup ? (
            <AppButton
              label="Use a different pickup address"
              variant="outline"
              onPress={() => {
                setPickupQuery('');
                setChangingPickup(true);
              }}
            />
          ) : (
            <>
              {!hasPickupPoint(o) ? (
                <Notice tone="warning" title="Your store has no map location yet">
                  <AppText variant="bodySmall">
                    Search for your pickup address below, or continue and choose flat-rate delivery with nationwide
                    or selected-states coverage.
                  </AppText>
                </Notice>
              ) : null}
              <AddressAutocompleteInput
                label="Pickup address"
                placeholder="Search for your pickup address"
                countryCode={countryCode || undefined}
                value={pickupQuery}
                onChangeText={setPickupQuery}
                onSelectAddress={(place) => {
                  if (place.latitude == null || place.longitude == null) {
                    setError('Choose an address from the list so we can find it on the map.');
                    return;
                  }
                  const address = [place.streetAddress, place.city, place.state].filter(Boolean).join(', ');
                  set({
                    pickup: {
                      address,
                      latitude: place.latitude,
                      longitude: place.longitude,
                      placeId: place.googlePlaceId,
                      countryCode: place.countryCode,
                      stateCode: place.stateCode,
                    },
                  });
                  setPickupQuery(address);
                  setError(null);
                  setChangingPickup(false);
                }}
              />
              {hasPickupPoint(o) ? (
                <AppButton
                  label={`Keep current address (${o.pickup?.address || 'saved location'})`}
                  variant="ghost"
                  onPress={() => setChangingPickup(false)}
                />
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {step === 'method' ? (
        <View style={partStyles.stack}>
          {legacyMethod ? (
            <Notice tone="warning">
              "{legacyMethod}" is no longer offered. Choose a price below; on the next step you set how much weight it
              covers and what each extra 0.1 kg costs.
            </Notice>
          ) : null}
          {methods.map((m) => (
            <ChoiceCard
              key={m.value}
              selected={o.pricing_method === m.value}
              title={m.title}
              body={m.body}
              badge={m.badge}
              onPress={() => set({ pricing_method: m.value })}
            />
          ))}
        </View>
      ) : null}

      {step === 'rates' && standard ? (
        <View style={partStyles.stack}>
          <AppText variant="bodySmall">
            AFOMA sets these prices, so there is nothing to enter. Buyers see the delivery fee at checkout.
          </AppText>
          <ReviewRow label="Price per km" value={formatAmount(STD.perKm, 'ngn')} />
          <ReviewRow label="Weight included" value={`Up to ${STD.includedKg} kg`} />
          <ReviewRow
            label={`Each extra ${STD.weightStepKg} kg, per ${STD.distanceStepKm} km`}
            value={formatAmount(STD.extraWeightFee, 'ngn')}
          />
          <AppText variant="label">Examples</AppText>
          <ReviewRow label="0.5 kg parcel, 12 km" value={formatAmount(afomaStandardFee(12, 0.5), 'ngn')} />
          <ReviewRow label="3 kg parcel, 20 km" value={formatAmount(afomaStandardFee(20, 3), 'ngn')} />
          <ReviewRow label="8 kg parcel, 25 km" value={formatAmount(afomaStandardFee(25, 8), 'ngn')} />
          <AppText variant="caption">
            Weight is each product's weight or its size-based weight (length × width × height in cm ÷{' '}
            {STD.volumetricDivisor}), whichever is higher, times quantity. A product without a weight counts as 0.5 kg.
          </AppText>
          {currency.toLowerCase() !== 'ngn' ? (
            <Notice tone="warning">
              Your store currency is {currency.toUpperCase()}, so buyers are charged the naira fee converted at today's
              exchange rate.
            </Notice>
          ) : null}
        </View>
      ) : null}

      {step === 'rates' && !standard ? (
        <View style={partStyles.stack}>
          {o.pricing_method === 'distance_bands' ? (
            <>
              <AppText variant="bodySmall">Set a fee for each distance range, measured by road.</AppText>
              <RangeEditor
                bands={(o.bands ?? []) as never}
                limitKey="max_km"
                unit="km"
                currency={currency}
                onChange={(bands) => set({ bands: bands as unknown as DistanceBand[] })}
              />
              {bandsNoOpenEnd ? (
                <Notice tone="warning">
                  Buyers further than your last range won't be able to order. Make the last range "and above" to cover
                  everyone.
                </Notice>
              ) : null}
            </>
          ) : null}
          {o.pricing_method === 'per_km' ? (
            <MoneyField label="Price per kilometre" currency={currency} value={o.per_km} onChange={(per_km) => set({ per_km })} />
          ) : null}
          {o.pricing_method === 'base_plus_km' ? (
            <>
              <MoneyField label="Base fee" currency={currency} value={o.base_fee} onChange={(base_fee) => set({ base_fee })} />
              <MoneyField label="Price per kilometre" currency={currency} value={o.per_km} onChange={(per_km) => set({ per_km })} />
            </>
          ) : null}
          {o.pricing_method === 'flat' ? (
            <MoneyField label="Delivery charge" currency={currency} value={o.flat} onChange={(flat) => set({ flat })} />
          ) : null}
          <View style={partStyles.stack}>
            <AppText variant="label">Your price covers orders up to</AppText>
            <SegmentedChoice
              value={String(includedKg)}
              options={WEIGHT_CHOICES}
              onChange={(kg) => set({ included_weight_kg: Number(kg) || DEFAULT_INCLUDED_WEIGHT_KG })}
            />
            <MoneyField
              label={`Each extra 0.1 kg above ${includedKg} kg costs`}
              currency={currency}
              value={o.extra_weight_fee}
              onChange={(extra_weight_fee) => set({ extra_weight_fee })}
            />
            <AppText variant="caption">
              {extraFee > 0
                ? `Example: a ${exampleWeight} kg order adds ${exampleSteps} × ${formatAmount(extraFee, currency)} = ${formatAmount(exampleSteps * extraFee, currency)} to the price above.`
                : 'Leave it at 0 to charge the same price whatever the order weighs.'}
            </AppText>
            <AppText variant="caption">
              Order weight is every product's weight × quantity, charged once per order. A product without a weight counts
              as 0.5 kg, so keep your product weights up to date.
            </AppText>
          </View>
          <AppText variant="caption">
            Amounts are in your store currency ({currency.toUpperCase()}). Delivery days come from each product's dispatch
            days.
          </AppText>
        </View>
      ) : null}

      {step === 'review' ? (
        <View style={partStyles.stack}>
          <ReviewRow label="Coverage" value={COVERAGE.find((c) => c.value === o.coverage_type)?.title ?? ''} />
          {o.coverage_type === 'local' ? <ReviewRow label="Radius" value={`${o.local_radius_km} km`} /> : null}
          {o.coverage_type === 'selected' ? (
            <ReviewRow label="States" value={(o.selected_states ?? []).map(stateName).join(', ')} />
          ) : null}
          {o.excluded_states?.length && o.coverage_type === 'nationwide' ? (
            <ReviewRow label="Not delivering to" value={o.excluded_states.map(stateName).join(', ')} />
          ) : null}
          {needsDistance(o) ? <ReviewRow label="Pickup" value={o.pickup?.address || 'Saved location'} /> : null}
          <ReviewRow label="Pricing" value={methods.find((m) => m.value === o.pricing_method)?.title ?? ''} />
          {o.pricing_method === 'distance_bands'
            ? (o.bands ?? []).map((b, i) => {
                const from = i === 0 ? 0 : o.bands![i - 1].max_km;
                const range = b.max_km == null ? `${from} km and above` : `${from} – ${b.max_km} km`;
                return <ReviewRow key={i} label={range} value={formatAmount(b.currencyPrice, currency)} />;
              })
            : null}
          {o.pricing_method === 'per_km' ? (
            <ReviewRow label="Per km" value={formatAmount(o.per_km?.currencyPrice, currency)} />
          ) : null}
          {o.pricing_method === 'base_plus_km' ? (
            <>
              <ReviewRow label="Base fee" value={formatAmount(o.base_fee?.currencyPrice, currency)} />
              <ReviewRow label="Per km" value={formatAmount(o.per_km?.currencyPrice, currency)} />
            </>
          ) : null}
          {o.pricing_method === 'flat' ? (
            <ReviewRow label="Delivery charge" value={formatAmount(o.flat?.currencyPrice, currency)} />
          ) : null}
          {standard ? (
            <>
              <ReviewRow label="Per km" value={formatAmount(STD.perKm, 'ngn')} />
              <ReviewRow label="Price covers" value={`Orders up to ${STD.includedKg} kg`} />
              <ReviewRow
                label={`Each extra ${STD.weightStepKg} kg, per ${STD.distanceStepKm} km`}
                value={formatAmount(STD.extraWeightFee, 'ngn')}
              />
              <ReviewRow label="Weight used" value="Actual or size-based, whichever is higher" />
            </>
          ) : (
            <>
              <ReviewRow label="Price covers" value={`Orders up to ${includedKg} kg`} />
              <ReviewRow
                label="Each extra 0.1 kg"
                value={extraFee > 0 ? formatAmount(extraFee, currency) : 'No extra charge'}
              />
            </>
          )}
          <ReviewRow label="Charged" value="Once per order" />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}
    </StepSheet>
  );
}
