import { useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, fieldFocus, radius, spacing } from '../../../../design-system';
import type { ChargeBasis, MoneyPair } from '../types/sellerShipping';
import {
  addRange,
  cleanDecimal,
  groupThousands,
  moneyText,
  rangeFrom,
  rangeLabel,
  setNoLimit,
  type PriceRange,
  type RangeLimit,
} from '../utils/sellerDeliveryUtils';
import { TextInput } from '../../../../components/ui/nativeText';
import { useFieldFocus } from '../../../../components/ui/useFieldFocus';

/* ------------------------------ Step sheet ------------------------------ */

export interface StepSheetProps {
  visible: boolean;
  title: string;
  /** "Domestic Seller Delivery" */
  name: string;
  step: number;
  of: number;
  error: string | null;
  backLabel: string;
  nextLabel: string;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Full-screen wizard shell: header, scrolling body, error line and Back / Continue footer. */
export function StepSheet({
  visible,
  title,
  name,
  step,
  of,
  error,
  backLabel,
  nextLabel,
  onBack,
  onNext,
  onClose,
  children,
}: StepSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { paddingTop: insets.top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="h3">{title}</AppText>
            <AppText variant="bodySmall" color="textSecondary">
              {`${name}, step ${step} of ${of}`}
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: of }, (_, i) => (
            <View key={i} style={[styles.progressPart, i < step && styles.progressDone]} />
          ))}
        </View>

        <ScrollView
          key={step}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          {error ? (
            <AppText variant="bodySmall" color="error" accessibilityRole="alert" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <View style={styles.footerButtons}>
            <AppButton label={backLabel} variant="outline" onPress={onBack} style={styles.footerButton} />
            <AppButton label={nextLabel} onPress={onNext} style={styles.footerButton} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ------------------------------ Choices ------------------------------ */

export function ChoiceCard({
  selected,
  title,
  body,
  hint,
  badge,
  onPress,
  children,
}: {
  selected: boolean;
  title: string;
  body?: string;
  hint?: string;
  badge?: string;
  onPress: () => void;
  /** Settings for this choice, shown inside the same card under a divider. */
  children?: ReactNode;
}) {
  const hasPanel = Array.isArray(children) ? children.some(Boolean) : !!children;
  return (
    <View style={[styles.cardFrame, selected && styles.cardSelected]}>
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.cardInner, pressed && styles.pressed]}
    >
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? colors.primary : colors.borderForm}
      />
      <View style={styles.cardText}>
        <View style={styles.cardTop}>
          <AppText variant="bodyMedium" style={styles.bold}>
            {title}
          </AppText>
          {badge ? (
            <AppText variant="caption" style={styles.badge}>
              {badge}
            </AppText>
          ) : null}
        </View>
        {body ? (
          <AppText variant="bodySmall" color="textSecondary">
            {body}
          </AppText>
        ) : null}
        {selected && hint ? <AppText variant="bodySmall">{hint}</AppText> : null}
      </View>
    </Pressable>
    {hasPanel ? <View style={styles.cardPanel}>{children}</View> : null}
    </View>
  );
}

export function SegmentedChoice<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={[styles.segmentItem, active && styles.segmentItemActive]}
          >
            <AppText variant="label" color={active ? 'textInverse' : 'textPrimary'}>
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChargeBasisChoice({
  value,
  onChange,
}: {
  value: ChargeBasis | undefined;
  onChange: (value: ChargeBasis) => void;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="label">Charge the fee</AppText>
      <SegmentedChoice
        value={value === 'per_item' ? 'per_item' : 'per_order'}
        options={[
          { value: 'per_order', label: 'Once per order' },
          { value: 'per_item', label: 'Per item' },
        ]}
        onChange={onChange}
      />
    </View>
  );
}

/* ------------------------------ Inputs ------------------------------ */

export function NumberField({
  label,
  name = label,
  compact = false,
  value,
  suffix,
  placeholder,
  onChange,
}: {
  label?: string;
  /** For screen readers, where no label shows. */
  name?: string;
  compact?: boolean;
  value: string;
  suffix?: string;
  placeholder?: string;
  onChange: (text: string) => void;
}) {
  const { focused, focusProps } = useFieldFocus();
  return (
    <View style={styles.fieldWrap}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View style={[styles.field, compact && styles.fieldCompact, focused && styles.fieldFocused]}>
        <TextInput
          accessibilityLabel={name}
          value={focused ? value : groupThousands(value)}
          onChangeText={(text) => onChange(cleanDecimal(text))}
          keyboardType="decimal-pad"
          placeholder={placeholder ?? '0'}
          placeholderTextColor={colors.textSubtle}
          style={styles.fieldInput}
          {...focusProps}
        />
        {suffix ? (
          <AppText variant="bodySmall" color="textSecondary">
            {suffix}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export function MoneyField({
  label,
  currency,
  value,
  onChange,
}: {
  label?: string;
  currency: string;
  value?: MoneyPair | null;
  onChange: (pair: MoneyPair) => void;
}) {
  return (
    <NumberField
      label={label}
      value={moneyText(value)}
      suffix={currency.toUpperCase()}
      onChange={(text) => onChange({ currencyPrice: text })}
    />
  );
}

/* ------------------------------ Range editor ------------------------------ */

/**
 * Prices by distance (km) or weight (kg), one line each. A range starts where the one before it ends;
 * only the last can be without a limit.
 */
export function RangeEditor({
  bands,
  limitKey,
  unit,
  currency,
  onChange,
}: {
  bands: PriceRange[];
  limitKey: RangeLimit;
  unit: 'km' | 'kg';
  currency: string;
  onChange: (bands: PriceRange[]) => void;
}) {
  const update = (i: number, patch: Partial<PriceRange>) =>
    onChange(bands.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const last = bands.length - 1;
  const noLimit = last >= 0 && bands[last][limitKey] == null;
  // Every "10 to" is as wide as the longest one (about 9 a digit), so the boxes line up.
  const fromWidth =
    22 + 9 * Math.max(...bands.map((b, i) => (b[limitKey] == null ? 1 : String(rangeFrom(bands, i, limitKey)).length)));

  // From 1,000 km the distance needs more of the line.
  const limitColumn = { flex: fromWidth > 50 ? 1.35 : 1 };

  return (
    <View style={styles.group}>
      <View style={styles.ranges}>
        <View style={[styles.rangeRow, styles.rangeHead]}>
          <AppText variant="bodySmall" color="textSecondary" style={[styles.flex, limitColumn]}>
            {unit === 'km' ? 'Distance' : 'Weight'}
          </AppText>
          <AppText variant="bodySmall" color="textSecondary" style={styles.flex}>
            {`Price (${currency.toUpperCase()})`}
          </AppText>
          {bands.length > 1 ? <View style={styles.remove} /> : null}
        </View>
        {bands.map((b, i) => (
          <View key={i} style={[styles.rangeRow, styles.rangeLine]}>
            {b[limitKey] == null ? (
              <AppText variant="bodySmall" style={[styles.flex, styles.bold, limitColumn]}>
                {rangeLabel(bands, i, limitKey)}
              </AppText>
            ) : (
              <View style={[styles.rangeLimit, limitColumn]}>
                <AppText variant="bodySmall" style={{ minWidth: fromWidth }}>{`${rangeFrom(bands, i, limitKey)} to`}</AppText>
                <View style={styles.flex}>
                  <NumberField
                    name={`Range ${i + 1} upper limit in ${unit}`}
                    compact
                    value={String(b[limitKey])}
                    suffix={unit}
                    onChange={(text) => update(i, { [limitKey]: text })}
                  />
                </View>
              </View>
            )}
            <View style={styles.flex}>
              <NumberField
                name={`Range ${i + 1} price`}
                compact
                value={moneyText(b)}
                onChange={(text) => update(i, { currencyPrice: text })}
              />
            </View>
            {bands.length > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove range ${i + 1}`}
                hitSlop={4}
                onPress={() => onChange(bands.filter((_, j) => j !== i))}
                style={styles.remove}
              >
                <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange(addRange(bands, limitKey))}
          style={({ pressed }) => [styles.rangeAdd, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={18} color={colors.primary} />
          <AppText variant="label" color="textLink">
            Add Range
          </AppText>
        </Pressable>
      </View>
      {last >= 0 ? (
        <View style={styles.noLimit}>
          <View style={styles.flex}>
            <AppText variant="label">No upper limit</AppText>
            <AppText variant="bodySmall" color="textSecondary">
              {`The last price is for everything over ${rangeFrom(bands, last, limitKey)} ${unit}`}
            </AppText>
          </View>
          <Switch
            accessibilityLabel="No upper limit"
            value={noLimit}
            onValueChange={(on) => onChange(setNoLimit(bands, limitKey, on))}
            trackColor={{ false: colors.borderForm, true: colors.primary }}
            thumbColor={colors.surfaceWhite}
          />
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------ Checklist ------------------------------ */

export interface CheckOption {
  value: string;
  label: string;
}

/** Searchable multi-select list (states or countries). Shows at most `limit` rows when searching a long list. */
export function CheckList({
  options,
  selected,
  onToggle,
  placeholder,
  limit = 60,
  flagged,
}: {
  options: CheckOption[];
  selected: string[];
  onToggle: (value: string) => void;
  placeholder?: string;
  limit?: number;
  /** Values shown in red (e.g. a country already used elsewhere). */
  flagged?: Set<string>;
}) {
  const [query, setQuery] = useState('');
  const { focused, focusProps } = useFieldFocus();
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase() === q)
      : options;
    return list.slice(0, limit);
  }, [limit, options, query]);
  const hidden = (query ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())).length : options.length) - filtered.length;

  return (
    <View style={styles.group}>
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder ?? 'Search'}
          placeholderTextColor={colors.textSubtle}
          style={styles.fieldInput}
          {...focusProps}
          autoCorrect={false}
        />
      </View>
      <View style={styles.checkBox}>
        {filtered.map((o) => {
          const on = selected.includes(o.value);
          const bad = flagged?.has(o.value);
          return (
            <Pressable
              key={o.value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(o.value)}
              style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}
            >
              <Ionicons
                name={on ? 'checkbox' : 'square-outline'}
                size={20}
                color={bad ? colors.error : on ? colors.primary : colors.textMuted}
              />
              <AppText variant="bodySmall" color={bad ? 'error' : 'textPrimary'} style={styles.flex}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
        {hidden > 0 ? (
          <AppText variant="caption" style={styles.more}>
            Search to see {hidden} more
          </AppText>
        ) : null}
        {!filtered.length ? (
          <AppText variant="caption" style={styles.more}>
            No matches
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export function Notice({ tone, title, children }: { tone: 'warning' | 'info' | 'error'; title?: string; children?: ReactNode }) {
  const toneStyle = tone === 'warning' ? styles.noticeWarning : tone === 'error' ? styles.noticeError : styles.noticeInfo;
  return (
    <View style={[styles.notice, toneStyle]}>
      {title ? (
        <AppText variant="label" color={tone === 'error' ? 'error' : tone === 'warning' ? 'warningText' : 'textPrimary'}>
          {title}
        </AppText>
      ) : null}
      {typeof children === 'string' ? <AppText variant="bodySmall">{children}</AppText> : children}
    </View>
  );
}

export function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <AppText variant="bodySmall" color="textSecondary" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="bodySmall" color="textPrimary" style={styles.reviewValue}>
        {value}
      </AppText>
    </View>
  );
}

export const partStyles = StyleSheet.create({
  stack: { gap: spacing.md },
  bold: { fontWeight: '700' },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  progressPart: { flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  progressDone: { backgroundColor: colors.primary },
  headerText: { flex: 1, gap: 2 },
  body: { flex: 1 },
  bodyContent: { padding: spacing.lg, gap: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  error: { lineHeight: 18 },
  footerButtons: { flexDirection: 'row', gap: spacing.md },
  footerButton: { flex: 1 },
  cardFrame: {
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cardInner: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg },
  cardText: { flex: 1, gap: spacing.xs },
  cardPanel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  cardSelected: { borderColor: colors.primary },
  cardTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  bold: { fontWeight: '700' },
  badge: {
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  segment: {
    flexDirection: 'row',
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderForm,
    overflow: 'hidden',
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, backgroundColor: colors.surface },
  segmentItemActive: { backgroundColor: colors.primary },
  group: { gap: spacing.sm },
  fieldWrap: { gap: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
    backgroundColor: colors.inputBackground,
  },
  fieldFocused: fieldFocus,
  fieldInput: { flex: 1, minWidth: 0, paddingVertical: spacing.sm, fontSize: 15, color: colors.textPrimary },
  fieldCompact: { paddingHorizontal: spacing.sm, gap: spacing.xs },
  ranges: {
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  rangeHead: { paddingBottom: 0 },
  rangeLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rangeLimit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rangeAdd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: 48 },
  remove: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  noLimit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  checkBox: {
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: spacing.xs,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  more: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  notice: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.medium, borderWidth: 1 },
  noticeWarning: { borderColor: colors.warning, backgroundColor: colors.warningBg },
  noticeError: { borderColor: colors.errorBorder, backgroundColor: colors.errorBg },
  noticeInfo: { borderColor: colors.border, backgroundColor: colors.primarySoft },
  reviewRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  reviewValue: { flex: 1, textAlign: 'right', fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
