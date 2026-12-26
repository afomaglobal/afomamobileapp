import { useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { ChargeBasis, MoneyPair } from '../types/sellerShipping';
import { cleanDecimal, moneyText } from '../utils/sellerDeliveryUtils';
import { TextInput } from '../../../../components/ui/nativeText';
import { useFieldFocus } from '../../../../components/ui/useFieldFocus';

/* ------------------------------ Step sheet ------------------------------ */

export interface StepSheetProps {
  visible: boolean;
  title: string;
  stepLabel: string;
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
  stepLabel,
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
            <AppText variant="caption" color="textSecondary">
              {stepLabel}
            </AppText>
            <AppText variant="h3">{title}</AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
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
      <View style={styles.cardTop}>
        <AppText variant="bodyMedium" style={styles.bold}>
          {title}
        </AppText>
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={selected ? colors.success : colors.textMuted}
        />
      </View>
      {badge ? (
        <AppText variant="caption" style={styles.badge}>
          {badge}
        </AppText>
      ) : null}
      {body ? <AppText variant="bodySmall">{body}</AppText> : null}
      {hint ? <AppText variant="caption">{hint}</AppText> : null}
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
  value,
  suffix,
  placeholder,
  onChange,
}: {
  label?: string;
  value: string;
  suffix?: string;
  placeholder?: string;
  onChange: (text: string) => void;
}) {
  const { focused, focusProps } = useFieldFocus();
  return (
    <View style={styles.fieldWrap}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <TextInput
          value={value}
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

type Band = MoneyPair & Record<string, unknown>;

/**
 * Edit distance (km) or weight (kg) ranges. Each row: "up to N unit" + fee.
 * The last row may be open-ended ("and above").
 */
export function RangeEditor({
  bands,
  limitKey,
  unit,
  currency,
  onChange,
}: {
  bands: Band[];
  limitKey: 'max_km' | 'max_kg';
  unit: 'km' | 'kg';
  currency: string;
  onChange: (bands: Band[]) => void;
}) {
  const limitText = (b: Band) => (b[limitKey] == null ? '' : String(b[limitKey]));
  const update = (i: number, patch: Partial<Band>) =>
    onChange(bands.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const lastOpen = bands.length > 0 && bands[bands.length - 1][limitKey] == null;

  return (
    <View style={styles.group}>
      {bands.map((b, i) => {
        const from = i === 0 ? 0 : limitText(bands[i - 1]) || '…';
        const isLast = i === bands.length - 1;
        const open = b[limitKey] == null;
        return (
          <View key={i} style={styles.band}>
            <View style={styles.bandHead}>
              <AppText variant="label">
                {open ? `${from} ${unit} and above` : `${from} – ${limitText(b) || '…'} ${unit}`}
              </AppText>
              {bands.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove range ${i + 1}`}
                  hitSlop={10}
                  onPress={() => onChange(bands.filter((_, j) => j !== i))}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.bandRow}>
              {open ? (
                <View style={styles.bandCol}>
                  <AppText variant="caption">Up to</AppText>
                  <AppText variant="bodySmall" style={styles.openLabel}>
                    No limit
                  </AppText>
                </View>
              ) : (
                <View style={styles.bandCol}>
                  <NumberField
                    label="Up to"
                    value={limitText(b)}
                    suffix={unit}
                    onChange={(text) => update(i, { [limitKey]: text } as Partial<Band>)}
                  />
                </View>
              )}
              <View style={styles.bandCol}>
                <MoneyField
                  label="Fee"
                  currency={currency}
                  value={b}
                  onChange={(pair) => update(i, { currencyPrice: pair.currencyPrice })}
                />
              </View>
            </View>
            {isLast ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  update(i, { [limitKey]: open ? Number(limitText(bands[i - 1] ?? b)) + 10 || 10 : null } as Partial<Band>)
                }
              >
                <AppText variant="caption" color="textLink">
                  {open ? 'Set an upper limit' : `Make this "and above" (no upper limit)`}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      <AppButton
        label="Add range"
        variant="outline"
        onPress={() => {
          const lastLimit = Number(limitText(bands[bands.length - 1] ?? ({} as Band))) || 0;
          const added: Band = { [limitKey]: lastLimit + 10, currencyPrice: '' } as Band;
          // Keep the open-ended range last.
          onChange(lastOpen ? [...bands.slice(0, -1), added, bands[bands.length - 1]] : [...bands, added]);
        }}
      />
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
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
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
  cardInner: { gap: spacing.xs, padding: spacing.md },
  cardPanel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.success,
  },
  cardSelected: { borderColor: colors.success, backgroundColor: colors.successBg },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  bold: { fontWeight: '700' },
  badge: {
    alignSelf: 'flex-start',
    color: colors.success,
    backgroundColor: colors.successBg,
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
  fieldFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.inputActive,
  },
  fieldInput: { flex: 1, paddingVertical: spacing.sm, fontSize: 15, color: colors.textPrimary },
  band: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  bandHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bandRow: { flexDirection: 'row', gap: spacing.md },
  bandCol: { flex: 1, gap: spacing.xs },
  openLabel: { paddingVertical: spacing.md },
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
  reviewRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs },
  reviewValue: { flex: 1, textAlign: 'right', fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
