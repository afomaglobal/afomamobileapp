import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { State } from 'country-state-city';

import { AddressAutocompleteInput } from '../../../../components/forms/AddressAutocompleteInput';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { hasPlacesApiKey } from '../../../../services/google/placesApi';
import type { SellerProfile } from '../../types/sellerProfile';
import type {
  CoverageType,
  DistanceBand,
  DomesticPricingMethod,
  SellerDeliveryOptions,
  SellerDeliveryRatePlan,
} from '../types/sellerShipping';
import {
  DEFAULT_INCLUDED_WEIGHT_KG,
  COVERAGE_NAMES,
  INCLUDED_WEIGHT_OPTIONS_KG,
  afomaBandLabel,
  afomaFee,
  describeAfomaBands,
  describeAfomaWeight,
  defaultDomesticOptions,
  domesticSteps,
  extraWeightSteps,
  finalizeDomesticOptions,
  formatAmount,
  hasPickupPoint,
  includedWeightKg,
  methodsFor,
  naira,
  needsDistance,
  pickupFromProfile,
  pickupParts,
  validateDomesticStep,
  type DomesticStep,
  type AfomaStandardRates,
} from '../utils/sellerDeliveryUtils';
import { useAfomaStandardRates } from '../hooks/useAfomaStandardRates';
import { PickupAddressForm } from './PickupAddressForm';
import { PickupCityWarning } from './PickupCityWarning';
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

/**
 * "Only in my state" is by distance and never leaves the seller's state; "My state + states I
 * choose" always includes the seller's state; "All of Nigeria" can leave states out. Price per km
 * only for "Only in my state" (methodsFor). One price applies wherever the seller delivers.
 */
const COVERAGE: { value: CoverageType; title: string; body: string; hint: string }[] = [
  {
    value: 'local',
    title: COVERAGE_NAMES.local,
    body: 'Deliver within a distance you choose from your pickup address, inside your own state.',
    hint: "Example: within 20 km. Buyers in other states can't choose your delivery.",
  },
  {
    value: 'selected',
    title: COVERAGE_NAMES.selected,
    body: 'Deliver anywhere in your own state, plus the other states you tick.',
    hint: 'Example: a Lagos seller ticks Ogun and Oyo, and delivers to Lagos, Ogun and Oyo.',
  },
  {
    value: 'nationwide',
    title: COVERAGE_NAMES.nationwide,
    body: 'Deliver anywhere in the country.',
    hint: "You can leave out states you can't reach.",
  },
];

const METHODS: { value: DomesticPricingMethod; title: string; body: string; badge?: string }[] = [
  {
    value: 'distance_bands',
    title: 'Band rates',
    badge: 'Best for most sellers',
    body: 'A different price for each distance range. The last range has no limit, so long trips stay affordable.',
  },
  { value: 'per_km', title: 'Price per km', body: 'One price for every kilometre travelled.' },
  {
    value: 'base_plus_km',
    title: 'Base fee + price per km',
    body: 'A starting fee plus an amount per kilometre.',
  },
  { value: 'flat', title: 'Flat rate', body: 'The same price for every delivery, whatever the distance.' },
];
const METHOD_TITLE: Record<string, string> = Object.fromEntries(METHODS.map((m) => [m.value, m.title]));

/** Older weight-only methods: still priced for sellers who saved them, no longer offered. */
const LEGACY_METHOD_LABEL: Partial<Record<DomesticPricingMethod, string>> = {
  weight_bands: 'By weight',
  base_plus_kg: 'Base fee + price per kg',
};

const ratePlans = (
  std: AfomaStandardRates,
): { value: SellerDeliveryRatePlan; title: string; body: string; hint?: string; badge?: string }[] => [
  {
    value: 'own',
    title: 'Set my own prices',
    badge: 'Recommended',
    body: 'Choose where you deliver and your prices: band rates, a flat rate, or a price per km for delivery in your area.',
  },
  {
    value: 'afoma_standard',
    title: 'Use AFOMA prices',
    body: 'AFOMA sets your delivery prices, so there is nothing to enter. You deliver anywhere in Nigeria yourself.',
    hint: `${describeAfomaBands(std)}. ${describeAfomaWeight(std)}.`,
  },
];

/** Example trips shown with AFOMA prices: [km, kg]. */
const AFOMA_EXAMPLES: [number, number][] = [
  [8, 0.5],
  [25, 1.5],
  [760, 1],
  [760, 3],
];

const WEIGHT_CHOICES = INCLUDED_WEIGHT_OPTIONS_KG.map((kg) => ({ value: String(kg), label: `${kg} kg` }));

const STEP_TITLE: Record<DomesticStep, string> = {
  plan: 'How do you want to charge for delivery?',
  standard: 'AFOMA prices',
  coverage: 'Where do you deliver?',
  pickup: 'Confirm your pickup location',
  method: 'How do you calculate delivery prices?',
  rates: 'Set your delivery rates',
  review: 'Review Seller Delivery',
};

export interface SellerDeliverySheetProps {
  visible: boolean;
  currency: string;
  profile: SellerProfile | null;
  initialOptions: SellerDeliveryOptions | null;
  /** AFOMA Shipping is on: buyers a Seller Delivery setup doesn't reach can still order. Not used here any more. */
  afomaShipping?: boolean;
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
  // Set when the saved price is no longer offered (older weight-only, or per km beyond local): the seller picks a new one.
  const [legacyMethod, setLegacyMethod] = useState<string | null>(null);
  // Web parity: the seller can search for a different pickup address right in this step.
  const [changingPickup, setChangingPickup] = useState(false);
  const [pickupQuery, setPickupQuery] = useState('');
  // Typed by hand: Google doesn't list the address, or can't be reached.
  const [typingPickup, setTypingPickup] = useState(!hasPlacesApiKey());
  const [editingPickup, setEditingPickup] = useState(false);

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
    const saved = merged.pricing_method as DomesticPricingMethod | undefined;
    const legacy =
      merged.rate_plan !== 'afoma_standard' && saved && !methodsFor(merged.coverage_type).includes(saved)
        ? LEGACY_METHOD_LABEL[saved] ?? METHOD_TITLE[saved] ?? saved
        : null;
    if (legacy) merged.pricing_method = undefined;
    // "Other states" pricing was removed: one price applies wherever the seller delivers.
    delete merged.other_states;
    // Own rates are recommended and preselected; sellers already on AFOMA Standard keep it selected.
    if (merged.rate_plan !== 'afoma_standard') merged.rate_plan = 'own';
    if (merged.rate_plan === 'afoma_standard' && !merged.pricing_method) merged.pricing_method = 'distance_bands';
    setLegacyMethod(legacy);
    setO(merged);
    setStepIdx(0);
    setError(null);
    setChangingPickup(false);
    setPickupQuery('');
    setTypingPickup(!hasPlacesApiKey());
    setEditingPickup(false);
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
  // The seller's own state: always covered by "My state + states I choose", so it isn't listed.
  const ownState = o.pickup?.stateCode || profile?.stateCode || '';
  const otherStates = states.filter((s) => s.value !== ownState);
  const set = (patch: Partial<SellerDeliveryOptions>) => {
    setError(null);
    setO((prev) => ({ ...prev, ...patch }));
  };
  const chooseCoverage = (coverage: CoverageType) =>
    set({
      coverage_type: coverage,
      // Price per km is only for "Only in my state": switch to band rates elsewhere.
      ...(!o.pricing_method || methodsFor(coverage).includes(o.pricing_method as DomesticPricingMethod)
        ? {}
        : { pricing_method: 'distance_bands' as const }),
    });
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
      onSave(finalizeDomesticOptions(o, ownState));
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
            AFOMA sets these prices, so there is nothing to enter. You deliver anywhere in Nigeria; buyers see the fee at
            checkout.
          </AppText>
          <Notice tone="info" title="Price by road distance">
            {std.bands.map((b, i) => (
              <ReviewRow key={i} label={afomaBandLabel(std.bands, i)} value={naira(b.price)} />
            ))}
            <AppText variant="caption">{`${describeAfomaWeight(std)}.`}</AppText>
          </Notice>
          <Notice tone="info" title="Examples">
            {AFOMA_EXAMPLES.map(([km, kg]) => (
              <ReviewRow key={`${km}-${kg}`} label={`${kg} kg, ${km} km`} value={naira(afomaFee(std, km, kg))} />
            ))}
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

      {step === 'coverage' ? (
        <View style={partStyles.stack}>
          {COVERAGE.map((c) => {
            const selected = o.coverage_type === c.value;
            return (
              <ChoiceCard
                key={c.value}
                selected={selected}
                title={c.title}
                body={c.body}
                hint={c.hint}
                onPress={() => chooseCoverage(c.value)}
              >
                {/* The chosen option's settings sit inside its card. */}
                {selected && c.value === 'local' ? (
                  <>
                    <NumberField
                      label="How far do you deliver from your pickup address?"
                      value={o.local_radius_km == null ? '' : String(o.local_radius_km)}
                      suffix="km"
                      placeholder="20"
                      onChange={(text) => set({ local_radius_km: text })}
                    />
                    <AppText variant="caption">Only buyers in your own state, even if the distance reaches further.</AppText>
                  </>
                ) : null}
                {selected && c.value === 'selected' ? (
                  <>
                    {states.length ? (
                      <>
                        <View style={styles.ownState}>
                          <AppText variant="bodySmall" color="primary" style={partStyles.bold}>
                            {ownState ? `✓ ${stateName(ownState)} (your state) is always included` : '✓ Your own state is always included'}
                          </AppText>
                        </View>
                        <AppText variant="label">
                          {`Add other states you deliver to (${(o.selected_states ?? []).filter((code) => code !== ownState).length})`}
                        </AppText>
                        <CheckList
                          options={otherStates}
                          selected={o.selected_states ?? []}
                          onToggle={(code) => toggleIn('selected_states', code)}
                          placeholder="Search states"
                        />
                      </>
                    ) : (
                      <Notice tone="warning">Add your store country in your profile to choose states.</Notice>
                    )}
                  </>
                ) : null}
                {selected && c.value === 'nationwide' && states.length ? (
                  <>
                    <AppText variant="label">{`Leave out states you can't reach (optional, ${o.excluded_states?.length ?? 0})`}</AppText>
                    <CheckList
                      options={states}
                      selected={o.excluded_states ?? []}
                      onToggle={(code) => toggleIn('excluded_states', code)}
                      placeholder="Search states"
                    />
                  </>
                ) : null}
              </ChoiceCard>
            );
          })}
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
                {o.pickup?.locationAccuracy === 'approximate'
                  ? 'We found your area, but not the exact street. Distances are measured from the middle of your area, so delivery prices can differ a little.'
                  : "Delivery distance is measured by road from here to the buyer's address."}
              </AppText>
            </Notice>
          ) : null}
          {hasPickupPoint(o) && !changingPickup ? (
            <>
              <PickupCityWarning city={pickupParts(o.pickup, profile, states).city} countryCode={o.pickup?.countryCode || countryCode} />
              <AppButton
                label="Edit Address"
                variant="outline"
                onPress={() => {
                  setEditingPickup(true);
                  setTypingPickup(true);
                  setChangingPickup(true);
                }}
              />
              <AppButton
                label="Use a different pickup address"
                variant="ghost"
                onPress={() => {
                  setPickupQuery('');
                  setEditingPickup(false);
                  setTypingPickup(!hasPlacesApiKey());
                  setChangingPickup(true);
                }}
              />
            </>
          ) : (
            <>
              {!hasPickupPoint(o) ? (
                <Notice tone="warning" title="Your store has no map location yet">
                  <AppText variant="bodySmall">
                    Search for your pickup address below or enter it manually, or continue and choose flat-rate delivery with nationwide
                    or selected-states coverage.
                  </AppText>
                </Notice>
              ) : null}
              {typingPickup ? (
                <PickupAddressForm
                  countryCode={countryCode}
                  profile={profile}
                  start={editingPickup ? pickupParts(o.pickup, profile, states) : profile}
                  states={states}
                  onPicked={(pickup) => {
                    set({ pickup });
                    setChangingPickup(false);
                  }}
                />
              ) : (
                <AddressAutocompleteInput
                  label="Pickup address"
                  placeholder="Search for your pickup address"
                  countryCode={countryCode || undefined}
                  value={pickupQuery}
                  onChangeText={setPickupQuery}
                  onUnavailable={() => setTypingPickup(true)}
                  onSelectAddress={(place) => {
                    if (place.latitude == null || place.longitude == null) {
                      setError('Choose an address from the list so we can find it on the map.');
                      return;
                    }
                    if (place.isArea) {
                      setError("That's a whole area. Pick your street, estate or building so delivery prices are right.");
                      return;
                    }
                    const address = [place.streetAddress, place.city, place.state].filter(Boolean).join(', ');
                    set({
                      pickup: {
                        address,
                        streetAddress: place.streetAddress,
                        city: place.city,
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
              )}
              {hasPlacesApiKey() ? (
                <AppButton
                  label={typingPickup ? 'Search for Address Instead' : "Can't Find It? Enter Address Manually"}
                  variant="ghost"
                  onPress={() => {
                    setError(null);
                    setTypingPickup(!typingPickup);
                  }}
                />
              ) : null}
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
              {`"${legacyMethod}" is no longer offered for this delivery area. Choose a price below; on the next step you set how much weight it covers and what each extra 0.1 kg costs.`}
            </Notice>
          ) : null}
          {METHODS.filter((m) => methodsFor(o.coverage_type).includes(m.value)).map((m) => (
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
            <MoneyField label="Price per km" currency={currency} value={o.per_km} onChange={(per_km) => set({ per_km })} />
          ) : null}
          {o.pricing_method === 'base_plus_km' ? (
            <>
              <MoneyField label="Base fee" currency={currency} value={o.base_fee} onChange={(base_fee) => set({ base_fee })} />
              <MoneyField label="Price per km" currency={currency} value={o.per_km} onChange={(per_km) => set({ per_km })} />
            </>
          ) : null}
          {o.pricing_method === 'flat' ? (
            <MoneyField label="Delivery charge" currency={currency} value={o.flat} onChange={(flat) => set({ flat })} />
          ) : null}
          <View style={partStyles.stack}>
            <AppText variant="label">Your delivery price covers orders up to</AppText>
            <SegmentedChoice
              value={String(includedKg)}
              options={WEIGHT_CHOICES}
              onChange={(kg) => set({ included_weight_kg: Number(kg) || DEFAULT_INCLUDED_WEIGHT_KG })}
            />
            <MoneyField
              label={`For heavier orders, add this for every extra 0.1 kg above ${includedKg} kg`}
              currency={currency}
              value={o.extra_weight_fee}
              onChange={(extra_weight_fee) => set({ extra_weight_fee })}
            />
            <AppText variant="caption">
              {extraFee > 0
                ? `Example: a ${exampleWeight} kg order is ${exampleSteps} × 0.1 kg over, so it adds ${exampleSteps} × ${formatAmount(extraFee, currency)} = ${formatAmount(exampleSteps * extraFee, currency)} to your delivery price.`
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
          <ReviewRow label="Prices" value="AFOMA prices" />
          <ReviewRow label="Where you deliver" value={COVERAGE_NAMES.nationwide} />
          {std.bands.map((b, i) => (
            <ReviewRow key={i} label={afomaBandLabel(std.bands, i)} value={naira(b.price)} />
          ))}
          <ReviewRow label="Heavier orders" value={describeAfomaWeight(std)} />
          <ReviewRow label="Charged" value="Once per order" />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}

      {step === 'review' && !standard ? (
        <View style={partStyles.stack}>
          {offerStandard ? <ReviewRow label="Prices" value="My own prices" /> : null}
          <ReviewRow label="Where you deliver" value={COVERAGE.find((c) => c.value === o.coverage_type)?.title ?? ''} />
          {o.coverage_type === 'local' ? <ReviewRow label="Distance" value={`Within ${o.local_radius_km} km`} /> : null}
          {o.coverage_type === 'selected' ? (
            <ReviewRow
              label="States"
              value={[
                ownState ? `${stateName(ownState)} (your state)` : 'Your state',
                ...(o.selected_states ?? []).filter((c) => c !== ownState).map(stateName),
              ].join(', ')}
            />
          ) : null}
          {o.excluded_states?.length && o.coverage_type === 'nationwide' ? (
            <ReviewRow label="Left out" value={o.excluded_states.map(stateName).join(', ')} />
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
          <ReviewRow label="Delivery price covers" value={`Orders up to ${includedKg} kg`} />
          <ReviewRow
            label="Every extra 0.1 kg"
            value={extraFee > 0 ? formatAmount(extraFee, currency) : 'No extra charge'}
          />
          <ReviewRow label="Charged" value="Once per order" />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}
    </StepSheet>
  );
}

const styles = StyleSheet.create({
  ownState: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
});
