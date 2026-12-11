import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { State } from 'country-state-city';

import { AppText } from '../../../../components/ui/AppText';
import type { SellerProfile } from '../../types/sellerProfile';
import type {
  CoverageType,
  DistanceBand,
  DomesticPricingMethod,
  SellerDeliveryOptions,
  WeightBand,
} from '../types/sellerShipping';
import {
  DOMESTIC_STEPS,
  defaultDomesticOptions,
  finalizeDomesticOptions,
  formatAmount,
  hasPickupPoint,
  isWeightPricing,
  needsDistance,
  pickupFromProfile,
  validateDomesticStep,
  type DomesticStep,
} from '../utils/sellerDeliveryUtils';
import {
  ChargeBasisChoice,
  CheckList,
  ChoiceCard,
  MoneyField,
  Notice,
  NumberField,
  RangeEditor,
  ReviewRow,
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
  { value: 'weight_bands', title: 'By weight', body: 'A different price for each weight range of the whole order.' },
  {
    value: 'base_plus_kg',
    title: 'Base fee + price per kg',
    body: 'A starting fee plus an amount for each kg the order weighs.',
  },
];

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

  // Reset from the saved options each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    const base = defaultDomesticOptions(profile);
    const merged: SellerDeliveryOptions = { ...base, ...(initialOptions ?? {}) };
    if (!merged.pickup) merged.pickup = pickupFromProfile(profile);
    if (!merged.bands?.length) merged.bands = base.bands;
    if (!merged.weight_bands?.length) merged.weight_bands = base.weight_bands;
    for (const k of ['per_km', 'per_kg', 'base_fee', 'flat'] as const) {
      if (!merged[k]) merged[k] = { currencyPrice: '' };
    }
    setO(merged);
    setStepIdx(0);
    setError(null);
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

  const weightNoOpenEnd =
    o.pricing_method === 'weight_bands' &&
    (o.weight_bands?.length ?? 0) > 0 &&
    o.weight_bands![o.weight_bands!.length - 1].max_kg != null;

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
          {hasPickupPoint(o) ? (
            <Notice tone="info" title="Pickup location">
              <AppText variant="bodySmall" color="textPrimary">
                {o.pickup?.address || 'Saved location'}
              </AppText>
              <AppText variant="caption">
                Delivery distance is measured by road from here to the buyer's address.
              </AppText>
            </Notice>
          ) : (
            <Notice tone="warning" title="Your store has no map location yet">
              <AppText variant="bodySmall">
                Distance pricing and local delivery need it. Set your store address on the AFOMA website, or continue and
                choose flat-rate delivery with nationwide or selected-states coverage.
              </AppText>
            </Notice>
          )}
          <AppText variant="caption">To change the pickup address, update your store address on the AFOMA website.</AppText>
        </View>
      ) : null}

      {step === 'method' ? (
        <View style={partStyles.stack}>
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
          {o.pricing_method === 'weight_bands' ? (
            <>
              <AppText variant="bodySmall">Set a fee for each weight range of the whole order.</AppText>
              <RangeEditor
                bands={(o.weight_bands ?? []) as never}
                limitKey="max_kg"
                unit="kg"
                currency={currency}
                onChange={(bands) => set({ weight_bands: bands as unknown as WeightBand[] })}
              />
              {weightNoOpenEnd ? (
                <Notice tone="warning">
                  Orders heavier than your last range can't use Seller Delivery. Make the last range "and above" to cover
                  them.
                </Notice>
              ) : null}
            </>
          ) : null}
          {o.pricing_method === 'base_plus_kg' ? (
            <>
              <MoneyField label="Base fee" currency={currency} value={o.base_fee} onChange={(base_fee) => set({ base_fee })} />
              <MoneyField label="Price per kg" currency={currency} value={o.per_kg} onChange={(per_kg) => set({ per_kg })} />
            </>
          ) : null}
          {isWeightPricing(o) ? (
            <AppText variant="caption">
              Weight is the total weight of all items in the order (each product's weight × quantity), so the fee is charged
              once per order. A product without a weight counts as 0 kg.
            </AppText>
          ) : (
            <ChargeBasisChoice value={o.charge_basis} onChange={(charge_basis) => set({ charge_basis })} />
          )}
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
          {o.pricing_method === 'weight_bands'
            ? (o.weight_bands ?? []).map((b, i) => {
                const from = i === 0 ? 0 : o.weight_bands![i - 1].max_kg;
                const range = b.max_kg == null ? `${from} kg and above` : `${from} – ${b.max_kg} kg`;
                return <ReviewRow key={i} label={range} value={formatAmount(b.currencyPrice, currency)} />;
              })
            : null}
          {o.pricing_method === 'base_plus_kg' ? (
            <>
              <ReviewRow label="Base fee" value={formatAmount(o.base_fee?.currencyPrice, currency)} />
              <ReviewRow label="Per kg" value={formatAmount(o.per_kg?.currencyPrice, currency)} />
            </>
          ) : null}
          <ReviewRow
            label="Charged"
            value={o.charge_basis === 'per_item' && !isWeightPricing(o) ? 'Per item' : 'Once per order'}
          />
          <Notice tone="info">
            You deliver these orders yourself. Remember to save your shipping settings after this step.
          </Notice>
        </View>
      ) : null}
    </StepSheet>
  );
}
