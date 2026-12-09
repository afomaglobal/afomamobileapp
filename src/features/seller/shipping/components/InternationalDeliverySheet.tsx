import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Country } from 'country-state-city';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getDefaultShippingZones } from '../api/sellerShippingApi';
import type {
  DefaultShippingZone,
  InternationalDestination,
  InternationalPricingMethod,
  SellerDeliveryOptions,
  WeightBand,
} from '../types/sellerShipping';
import {
  FALLBACK_DEFAULT_ZONES,
  INTERNATIONAL_METHOD_LABEL,
  REST_OF_WORLD_NAME,
  countryName,
  destinationsFromOptions,
  emptyDestinationPricing,
  finalizeInternationalOptions,
  findOverlaps,
  formatAmount,
  validateDestinationList,
  validateDestinationPricing,
} from '../utils/sellerDeliveryUtils';
import {
  ChargeBasisChoice,
  CheckList,
  MoneyField,
  Notice,
  RangeEditor,
  ReviewRow,
  SegmentedChoice,
  StepSheet,
  partStyles,
} from './SellerDeliveryParts';

const STEPS = ['destinations', 'prices', 'review'] as const;
type Step = (typeof STEPS)[number];

const STEP_TITLE: Record<Step, string> = {
  destinations: 'Where do you ship?',
  prices: 'Set prices per destination',
  review: 'Review international delivery',
};

const METHOD_OPTIONS = (Object.keys(INTERNATIONAL_METHOD_LABEL) as InternationalPricingMethod[]).map((value) => ({
  value,
  label: INTERNATIONAL_METHOD_LABEL[value],
}));

export interface InternationalDeliverySheetProps {
  visible: boolean;
  currency: string;
  sellerCountryCode?: string;
  initialOptions: SellerDeliveryOptions | null;
  onClose: () => void;
  onSave: (options: SellerDeliveryOptions) => void;
}

export function InternationalDeliverySheet({
  visible,
  currency,
  sellerCountryCode,
  initialOptions,
  onClose,
  onSave,
}: InternationalDeliverySheetProps) {
  const [destinations, setDestinations] = useState<InternationalDestination[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [zones, setZones] = useState<DefaultShippingZone[]>(FALLBACK_DEFAULT_ZONES);
  /** Which picker is open: adding a country, or editing a zone's countries (by index). */
  const [picker, setPicker] = useState<'country' | number | null>(null);

  useEffect(() => {
    if (!visible) return;
    setDestinations(destinationsFromOptions(initialOptions));
    setStepIdx(0);
    setError(null);
    setPicker(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getDefaultShippingZones()
      .then((list) => {
        if (!cancelled && list.length) setZones(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const own = sellerCountryCode?.trim().toUpperCase();
  const countryOptions = useMemo(
    () =>
      Country.getAllCountries()
        .filter((c) => c.isoCode !== own)
        .map((c) => ({ value: c.isoCode, label: c.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [own],
  );
  const overlaps = useMemo(() => findOverlaps(destinations), [destinations]);
  const flagged = useMemo(() => new Set(overlaps.keys()), [overlaps]);

  const step = STEPS[stepIdx];
  const change = (next: InternationalDestination[]) => {
    setError(null);
    setDestinations(next);
  };
  const update = (i: number, patch: Partial<InternationalDestination>) =>
    change(destinations.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const add = (d: Omit<InternationalDestination, keyof ReturnType<typeof emptyDestinationPricing>>) => {
    // Keep "All other countries" last.
    const rest = destinations.filter((x) => x.type === 'rest');
    const others = destinations.filter((x) => x.type !== 'rest');
    change([...others, { ...emptyDestinationPricing(), ...d }, ...rest]);
  };

  const next = () => {
    if (step === 'destinations') {
      const msg = validateDestinationList(destinations);
      if (msg) return setError(msg);
    }
    if (step === 'prices') {
      for (const d of destinations) {
        const msg = validateDestinationPricing(d);
        if (msg) return setError(msg);
      }
    }
    if (step === 'review') {
      onSave(finalizeInternationalOptions(destinations));
      onClose();
      return;
    }
    setError(null);
    setPicker(null);
    setStepIdx((i) => i + 1);
  };
  const back = () => {
    setError(null);
    if (stepIdx === 0) onClose();
    else setStepIdx((i) => i - 1);
  };

  const hasRest = destinations.some((d) => d.type === 'rest');
  const usedZoneKeys = new Set(destinations.map((d) => d.zone_key).filter(Boolean));

  return (
    <StepSheet
      visible={visible}
      title={STEP_TITLE[step]}
      stepLabel={`International Seller Delivery · Step ${stepIdx + 1} of ${STEPS.length}`}
      error={error}
      backLabel={stepIdx === 0 ? 'Cancel' : 'Back'}
      nextLabel={step === 'review' ? 'Save Seller Delivery' : 'Continue'}
      onBack={back}
      onNext={next}
      onClose={onClose}
    >
      {step === 'destinations' ? (
        <View style={partStyles.stack}>
          <AppText variant="bodySmall">
            Add single countries, AFOMA zones (you can edit them) or your own zones. Buyers in countries you don't list
            can't order unless you add "All other countries".
          </AppText>

          {overlaps.size ? (
            <Notice tone="error" title="A country is in more than one place">
              {[...overlaps].map(([code, names]) => (
                <AppText key={code} variant="bodySmall" color="error">
                  {countryName(code)}: {names.join(', ')}
                </AppText>
              ))}
            </Notice>
          ) : null}

          {destinations.map((d, i) => (
            <View key={`${d.type}-${d.zone_key ?? ''}-${i}`} style={styles.dest}>
              <View style={styles.destHead}>
                {d.type === 'zone' ? (
                  <TextInput
                    value={d.name}
                    onChangeText={(name) => update(i, { name })}
                    placeholder="Zone name"
                    placeholderTextColor={colors.textSubtle}
                    style={styles.nameInput}
                  />
                ) : (
                  <AppText variant="bodyMedium" style={[partStyles.bold, styles.flex]}>
                    {d.name}
                  </AppText>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${d.name || 'zone'}`}
                  hitSlop={10}
                  onPress={() => {
                    setPicker(null);
                    change(destinations.filter((_, j) => j !== i));
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </Pressable>
              </View>
              <AppText variant="caption">
                {d.type === 'rest'
                  ? 'Every country not listed above'
                  : d.type === 'country'
                    ? 'Country'
                    : `Zone · ${d.countries.length} ${d.countries.length === 1 ? 'country' : 'countries'}`}
              </AppText>

              {d.type === 'zone' ? (
                <>
                  <View style={styles.chips}>
                    {d.countries.map((c) => (
                      <Pressable
                        key={c}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${countryName(c)}`}
                        onPress={() => update(i, { countries: d.countries.filter((x) => x !== c) })}
                        style={[styles.chip, flagged.has(c) && styles.chipBad]}
                      >
                        <AppText variant="caption" color={flagged.has(c) ? 'error' : 'textPrimary'}>
                          {countryName(c)}
                        </AppText>
                        <Ionicons name="close" size={12} color={flagged.has(c) ? colors.error : colors.textMuted} />
                      </Pressable>
                    ))}
                  </View>
                  <AppButton
                    label={picker === i ? 'Done adding countries' : 'Add countries to this zone'}
                    variant="ghost"
                    onPress={() => setPicker(picker === i ? null : i)}
                  />
                  {picker === i ? (
                    <CheckList
                      options={countryOptions}
                      selected={d.countries}
                      flagged={flagged}
                      placeholder="Search countries"
                      limit={40}
                      onToggle={(code) =>
                        update(i, {
                          countries: d.countries.includes(code)
                            ? d.countries.filter((x) => x !== code)
                            : [...d.countries, code],
                        })
                      }
                    />
                  ) : null}
                </>
              ) : d.type === 'country' && flagged.has(d.countries[0]) ? (
                <AppText variant="caption" color="error">
                  Also in another zone
                </AppText>
              ) : null}
            </View>
          ))}

          <AppText variant="label">Add a destination</AppText>
          <AppButton
            label={picker === 'country' ? 'Close country list' : 'Add a country'}
            variant="outline"
            onPress={() => setPicker(picker === 'country' ? null : 'country')}
          />
          {picker === 'country' ? (
            <CheckList
              options={countryOptions}
              selected={destinations.filter((d) => d.type === 'country').map((d) => d.countries[0])}
              flagged={flagged}
              placeholder="Search countries"
              limit={40}
              onToggle={(code) => {
                const existing = destinations.findIndex((d) => d.type === 'country' && d.countries[0] === code);
                if (existing >= 0) change(destinations.filter((_, j) => j !== existing));
                else add({ type: 'country', name: countryName(code), countries: [code], zone_key: null });
              }}
            />
          ) : null}

          <View style={styles.zoneButtons}>
            {zones.map((z) => (
              <AppButton
                key={z.key}
                label={`AFOMA zone: ${z.name}`}
                variant="outline"
                disabled={usedZoneKeys.has(z.key)}
                onPress={() => add({ type: 'zone', name: z.name, zone_key: z.key, countries: [...z.countries] })}
              />
            ))}
          </View>
          <AppButton
            label="Create your own zone"
            variant="outline"
            onPress={() => {
              add({ type: 'zone', name: '', zone_key: null, countries: [] });
              setPicker(destinations.filter((d) => d.type !== 'rest').length);
            }}
          />
          <AppButton
            label={`Add "${REST_OF_WORLD_NAME}"`}
            variant="outline"
            disabled={hasRest}
            onPress={() => change([...destinations, { ...emptyDestinationPricing(), type: 'rest', name: REST_OF_WORLD_NAME, countries: [], zone_key: null }])}
          />
        </View>
      ) : null}

      {step === 'prices' ? (
        <View style={partStyles.stack}>
          <AppText variant="bodySmall">
            Weight is the products' actual weight × quantity. Amounts are in {currency.toUpperCase()}.
          </AppText>
          {destinations.map((d, i) => {
            const bands = d.weight_bands ?? [];
            const capped = d.pricing_method === 'weight_bands' && bands.length > 0 && bands[bands.length - 1].max_kg != null;
            return (
              <View key={i} style={styles.dest}>
                <AppText variant="bodyMedium" style={partStyles.bold}>
                  {d.name}
                </AppText>
                <SegmentedChoice
                  value={d.pricing_method}
                  options={METHOD_OPTIONS}
                  onChange={(pricing_method) => update(i, { pricing_method })}
                />
                {d.pricing_method === 'flat' ? (
                  <>
                    <MoneyField label="Delivery charge" currency={currency} value={d.flat} onChange={(flat) => update(i, { flat })} />
                    <ChargeBasisChoice value={d.charge_basis} onChange={(charge_basis) => update(i, { charge_basis })} />
                  </>
                ) : null}
                {d.pricing_method === 'weight_bands' ? (
                  <>
                    <RangeEditor
                      bands={bands as never}
                      limitKey="max_kg"
                      unit="kg"
                      currency={currency}
                      onChange={(next) => update(i, { weight_bands: next as unknown as WeightBand[] })}
                    />
                    {capped ? (
                      <Notice tone="warning">
                        Orders heavier than your last range can't ship here. Make the last range "and above" to accept
                        any weight.
                      </Notice>
                    ) : null}
                  </>
                ) : null}
                {d.pricing_method === 'base_plus_kg' ? (
                  <>
                    <MoneyField label="Base fee" currency={currency} value={d.base_fee} onChange={(base_fee) => update(i, { base_fee })} />
                    <MoneyField label="Price per kg" currency={currency} value={d.per_kg} onChange={(per_kg) => update(i, { per_kg })} />
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {step === 'review' ? (
        <View style={partStyles.stack}>
          {destinations.map((d, i) => (
            <View key={i} style={styles.dest}>
              <AppText variant="bodyMedium" style={partStyles.bold}>
                {d.name}
              </AppText>
              {d.type === 'zone' ? (
                <AppText variant="caption">{d.countries.map(countryName).join(', ')}</AppText>
              ) : null}
              <ReviewRow label="Pricing" value={INTERNATIONAL_METHOD_LABEL[d.pricing_method]} />
              {d.pricing_method === 'flat' ? (
                <ReviewRow
                  label={d.charge_basis === 'per_item' ? 'Per item' : 'Per order'}
                  value={formatAmount(d.flat?.currencyPrice, currency)}
                />
              ) : null}
              {d.pricing_method === 'weight_bands'
                ? (d.weight_bands ?? []).map((b, j, all) => {
                    const from = j === 0 ? 0 : all[j - 1].max_kg;
                    return (
                      <ReviewRow
                        key={j}
                        label={b.max_kg == null ? `${from} kg and above` : `${from} – ${b.max_kg} kg`}
                        value={formatAmount(b.currencyPrice, currency)}
                      />
                    );
                  })
                : null}
              {d.pricing_method === 'base_plus_kg' ? (
                <ReviewRow
                  label="Base + per kg"
                  value={`${formatAmount(d.base_fee?.currencyPrice, currency)} + ${formatAmount(d.per_kg?.currencyPrice, currency)}/kg`}
                />
              ) : null}
            </View>
          ))}
          {!hasRest ? (
            <Notice tone="warning">Buyers in countries not listed here won't be able to order from you.</Notice>
          ) : null}
          <Notice tone="info">Remember to save your shipping settings after this step.</Notice>
        </View>
      ) : null}
    </StepSheet>
  );
}

const styles = StyleSheet.create({
  dest: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  destHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nameInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderForm,
  },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  chipBad: { borderColor: colors.error, backgroundColor: colors.errorBg },
  zoneButtons: { gap: spacing.sm },
});
