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
  OtherStatesMode,
  OtherStatesPricing,
  SellerDeliveryOptions,
  SellerDeliveryRatePlan,
} from '../types/sellerShipping';
import {
  DEFAULT_INCLUDED_WEIGHT_KG,
  INCLUDED_WEIGHT_OPTIONS_KG,
  afomaZoneFee,
  describeZone,
  defaultDomesticOptions,
  domesticSteps,
  extraWeightSteps,
  finalizeDomesticOptions,
  formatAmount,
  hasPickupPoint,
  includedWeightKg,
  naira,
  needsDistance,
  pickupFromProfile,
  validateDomesticStep,
  type DomesticStep,
  type AfomaStandardRates,
} from '../utils/sellerDeliveryUtils';
import { useAfomaStandardRates } from '../hooks/useAfomaStandardRates';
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

const METHODS: { value: DomesticPricingMethod; title: string; body: string; badge?: string }[] = [
  {
    value: 'distance_bands',
    title: 'Distance bands',
    badge: 'Best for most sellers',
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

const ratePlans = (
  std: AfomaStandardRates,
): { value: SellerDeliveryRatePlan; title: string; body: string; hint?: string; badge?: string }[] => [
  {
    value: 'afoma_standard',
    title: 'AFOMA Standard',
    badge: 'Recommended',
    body: 'AFOMA sets your delivery prices, so there is nothing to enter. You still deliver the orders yourself.',
    hint: `Your state: ${naira(std.same_state.per_km)} per km. Other states: ${naira(std.other_states.per_km)} per km. Plus extra weight.`,
  },
  {
    value: 'own',
    title: 'Set my own rates',
    body: 'Choose where you deliver and your own prices: distance bands, per km, base fee + per km or a flat rate.',
  },
];

const otherStatesChoices = (std: AfomaStandardRates): { value: OtherStatesMode; title: string; body: string }[] => [
  { value: 'own', title: 'My own price by weight', body: 'You set the price for the first 1 kg and for each extra kg, whatever the distance.' },
  { value: 'afoma', title: "Use AFOMA's other-state rate", body: `${describeZone(std.other_states)}.` },
  { value: 'none', title: "I don't deliver to other states", body: "Buyers outside your state can't choose Seller Delivery." },
];
const EXAMPLE_OTHER_KM = 760;
const OTHER_STATES_LABEL: Record<string, string> = {
  own: 'Your price by weight',
  afoma: "AFOMA's other-state rate",
  none: 'Not delivering',
};

const WEIGHT_CHOICES = INCLUDED_WEIGHT_OPTIONS_KG.map((kg) => ({ value: String(kg), label: `${kg} kg` }));

const STEP_TITLE: Record<DomesticStep, string> = {
  plan: 'How do you want to charge for delivery?',
  standard: 'AFOMA Standard rates',
  other: 'Buyers in other states',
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
  /** AFOMA Shipping is on: buyers a Seller Delivery setup doesn't reach can still order. */
  afomaShipping?: boolean;
  onClose: () => void;
  onSave: (options: SellerDeliveryOptions) => void;
}

export function SellerDeliverySheet({
  visible,
  currency,
  profile,
  initialOptions,
  afomaShipping = false,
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
    // New setup: Nigerian sellers start on AFOMA Standard; a saved own setup stays own.
    const ng = (profile?.countryCode ?? '').toUpperCase() === 'NG';
    if (merged.rate_plan !== 'afoma_standard') merged.rate_plan = initialOptions || !ng ? 'own' : 'afoma_standard';
    if (merged.rate_plan === 'afoma_standard' && !merged.pricing_method) merged.pricing_method = 'distance_bands';
    merged.other_states = {
      mode: merged.other_states?.mode ?? '',
      first_kg: merged.other_states?.first_kg ?? { currencyPrice: '' },
      per_extra_kg: merged.other_states?.per_extra_kg ?? { currencyPrice: '' },
    };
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

  // AFOMA Standard is in naira: offered to Nigerian sellers, and to anyone already on it.
  const offerStandard = countryCode === 'NG' || initialOptions?.rate_plan === 'afoma_standard';
  const steps = domesticSteps(o, offerStandard);
  const step = steps[Math.min(stepIdx, steps.length - 1)];
  const standard = o.rate_plan === 'afoma_standard';
  const std = useAfomaStandardRates(visible && offerStandard);
  const otherMode = o.other_states?.mode ?? '';
  const setOther = (patch: Partial<OtherStatesPricing>) =>
    set({ other_states: { mode: otherMode, ...o.other_states, ...patch } });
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
      title={
        step === 'method' && o.coverage_type !== 'local' ? 'How do you price delivery within your state?' : STEP_TITLE[step]
      }
      stepLabel={`Domestic Seller Delivery · Step ${stepIdx + 1} of ${steps.length}`}
      error={error}
      backLabel={stepIdx === 0 ? 'Cancel' : 'Back'}
      nextLabel={step === 'review' ? 'Save Seller Delivery' : 'Continue'}
      onBack={back}
      onNext={next}
      onClose={onClose}
    >
      {step === 'plan' ? (
        <View style={partStyles.stack}>
          {ratePlans(std).map((p) => (
            <ChoiceCard
              key={p.value}
              selected={o.rate_plan === p.value}
              title={p.title}
              body={p.body}
              hint={p.hint}
              badge={p.badge}
              onPress={() => set({ rate_plan: p.value })}
            />
          ))}
          <AppText variant="caption">
            Seller Delivery means you deliver the orders yourself. AFOMA Shipping, where AFOMA handles delivery, is a
            separate option on your shipping page.
          </AppText>
        </View>
      ) : null}

      {step === 'standard' ? (
        <View style={partStyles.stack}>
          <AppText variant="bodySmall">
            AFOMA sets these prices, so there is nothing to enter. You deliver nationwide; buyers see the fee at checkout.
          </AppText>
          {(
            [
              ['Buyers in your state', std.same_state],
              ['Buyers in other states', std.other_states],
            ] as const
          ).map(([label, z]) => (
            <Notice key={label} tone="info" title={label}>
              <ReviewRow label="Price per km of road distance" value={naira(z.per_km)} />
              <ReviewRow label="Price covers orders up to" value={`${z.included_weight_kg} kg`} />
              <ReviewRow
                label="Each extra 0.1 kg"
                value={`${naira(z.extra_weight_fee)}${z.extra_weight_per_km > 0 ? ` per ${z.extra_weight_per_km} km` : ''}`}
              />
            </Notice>
          ))}
          <Notice tone="info" title="Examples">
            <ReviewRow label="0.5 kg, 12 km, same state" value={naira(afomaZoneFee(std.same_state, 12, 0.5))} />
            <ReviewRow label="3 kg, 25 km, same state" value={naira(afomaZoneFee(std.same_state, 25, 3))} />
            <ReviewRow
              label={`1 kg, ${EXAMPLE_OTHER_KM} km, another state`}
              value={naira(afomaZoneFee(std.other_states, EXAMPLE_OTHER_KM, 1))}
            />
            <ReviewRow
              label={`3 kg, ${EXAMPLE_OTHER_KM} km, another state`}
              value={naira(afomaZoneFee(std.other_states, EXAMPLE_OTHER_KM, 3))}
            />
          </Notice>
          <AppText variant="caption">
            {`Order weight is every product's weight × quantity. A product without a weight counts as 0.5 kg, so keep your product weights up to date.${
              currency.toLowerCase() !== 'ngn'
                ? ` Your store currency is ${currency.toUpperCase()}, so buyers pay these amounts converted at today's rate.`
                : ''
            }`}
          </AppText>
        </View>
      ) : null}

      {step === 'other' ? (
        <View style={partStyles.stack}>
          <AppText variant="bodySmall">
            Your distance price is for buyers in your own state. Choose what buyers in other states pay.
          </AppText>
          {otherStatesChoices(std).filter((x) => x.value !== 'afoma' || offerStandard).map((x) => (
            <ChoiceCard
              key={x.value}
              selected={otherMode === x.value}
              title={x.title}
              body={x.body}
              onPress={() => setOther({ mode: x.value })}
            />
          ))}
          {otherMode === 'own' ? (
            <>
              <MoneyField
                label="First 1 kg"
                currency={currency}
                value={o.other_states?.first_kg}
                onChange={(first_kg) => setOther({ first_kg })}
              />
              <MoneyField
                label="Each extra kg"
                currency={currency}
                value={o.other_states?.per_extra_kg}
                onChange={(per_extra_kg) => setOther({ per_extra_kg })}
              />
              <AppText variant="caption">
                {`Example: a 3 kg order = ${formatAmount(
                  (Number(o.other_states?.first_kg?.currencyPrice) || 0) + 2 * (Number(o.other_states?.per_extra_kg?.currencyPrice) || 0),
                  currency,
                )}`}
              </AppText>
            </>
          ) : null}
          {otherMode === 'none' && !afomaShipping ? (
            <Notice tone="warning">
              AFOMA Shipping is off, so buyers in other states won't be able to order from you. Turn on AFOMA Shipping to
              reach them.
            </Notice>
          ) : null}
        </View>
      ) : null}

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
          {METHODS.map((m) => (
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

      {step === 'rates' ? (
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
              {"Order weight is every product's weight × quantity, charged once per order. A product without a weight counts as 0.5 kg, so keep your product weights up to date."}
            </AppText>
          </View>
          <AppText variant="caption">
            Amounts are in your store currency ({currency.toUpperCase()}). Delivery days come from each product's dispatch
            days.
          </AppText>
        </View>
      ) : null}

      {step === 'review' && standard ? (
        <View style={partStyles.stack}>
          <ReviewRow label="Pricing" value="AFOMA Standard" />
          <ReviewRow label="Coverage" value="Nationwide" />
          <ReviewRow label="Your state" value={describeZone(std.same_state)} />
          <ReviewRow label="Other states" value={describeZone(std.other_states)} />
          <ReviewRow label="Charged" value="Once per order" />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}

      {step === 'review' && !standard ? (
        <View style={partStyles.stack}>
          {offerStandard ? <ReviewRow label="Pricing plan" value="My own rates" /> : null}
          <ReviewRow label="Coverage" value={COVERAGE.find((c) => c.value === o.coverage_type)?.title ?? ''} />
          {o.coverage_type === 'local' ? <ReviewRow label="Radius" value={`${o.local_radius_km} km`} /> : null}
          {o.coverage_type === 'selected' ? (
            <ReviewRow label="States" value={(o.selected_states ?? []).map(stateName).join(', ')} />
          ) : null}
          {o.excluded_states?.length && o.coverage_type === 'nationwide' ? (
            <ReviewRow label="Not delivering to" value={o.excluded_states.map(stateName).join(', ')} />
          ) : null}
          {needsDistance(o) ? <ReviewRow label="Pickup" value={o.pickup?.address || 'Saved location'} /> : null}
          <ReviewRow label="Pricing" value={METHODS.find((m) => m.value === o.pricing_method)?.title ?? ''} />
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
          <ReviewRow label="Price covers" value={`Orders up to ${includedKg} kg`} />
          <ReviewRow
            label="Each extra 0.1 kg"
            value={extraFee > 0 ? formatAmount(extraFee, currency) : 'No extra charge'}
          />
          {o.coverage_type !== 'local' ? (
            <ReviewRow
              label="Other states"
              value={
                otherMode === 'own'
                  ? `${formatAmount(o.other_states?.first_kg?.currencyPrice, currency)} first 1 kg + ${formatAmount(o.other_states?.per_extra_kg?.currencyPrice, currency)} per extra kg`
                  : OTHER_STATES_LABEL[otherMode] ?? ''
              }
            />
          ) : null}
          <ReviewRow label="Charged" value="Once per order" />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}
    </StepSheet>
  );
}
