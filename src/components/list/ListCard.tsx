import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, layout, radius, shadows, spacing } from '../../design-system';
import { AppButton } from '../ui/AppButton';
import { AppText } from '../ui/AppText';
import { BottomSheet } from '../ui/BottomSheet';

/**
 * One card for every listing (products, services, orders, sellers…), as ListGrid's cards on the phone
 * website: photo, name, one line that matters, and a switch or a total on the right. Labels show only
 * when something is not normal; the rest is on the item's own page.
 */
export type ListCardTone = 'success' | 'warning' | 'danger' | 'neutral';

const TONES: Record<ListCardTone, { text: string; background: string }> = {
  success: { text: colors.success, background: colors.successBg },
  warning: { text: colors.warningText, background: colors.warningBg },
  danger: { text: colors.error, background: colors.errorBg },
  neutral: { text: colors.textSecondary, background: colors.background },
};

export interface ListCardProps {
  title: string;
  /** null or '' shows a placeholder; leave it out when there is never a photo. */
  image?: string | null;
  /** For people: a round photo, or these letters when there is none. */
  initials?: string;
  dimmed?: boolean;
  /** Under the name: ListLine or ListText. */
  children?: ReactNode;
  status?: { label: string; tone: ListCardTone } | null;
  /** On the right: ListSwitch or ListAmount. */
  end?: ReactNode;
  /** The name starts at the top, level with the ListAmount beside it. */
  top?: boolean;
  /** A button on the right that does something else than opening the item. */
  action?: ReactNode;
  /** Under the row: ListFix. */
  note?: ReactNode;
  busy?: boolean;
  /** Leave out when there is nothing to open: the card then only shows. */
  onPress?: () => void;
  /** Leave out when there is nothing else to do: the whole card then opens the item. */
  onMenuPress?: () => void;
  /** A checkbox under the menu, for a list that is about choosing. */
  tick?: { checked: boolean; label: string; onChange: () => void; disabled?: boolean };
  /** Read out for a card that opens as a whole. */
  accessibilityLabel?: string;
}

export function ListCard({
  title,
  image,
  initials,
  dimmed = false,
  children,
  status,
  end,
  top = false,
  action,
  note,
  busy = false,
  onPress,
  onMenuPress,
  tick,
  accessibilityLabel,
}: ListCardProps) {
  // A person's photo that doesn't load gives way to the initials.
  const [broken, setBroken] = useState<string | null>(null);
  const photo = image && !(initials != null && broken === image) ? (
    <Image
      source={{ uri: image }}
      style={[styles.photo, initials != null && styles.person, dimmed && styles.dimmed]}
      resizeMode="cover"
      onError={() => setBroken(image)}
    />
  ) : initials != null ? (
    <View style={[styles.photo, styles.placeholder, styles.person, styles.initials]}>
      <AppText variant="bodyMedium" color="textInverse" style={styles.strong}>
        {initials}
      </AppText>
    </View>
  ) : image === undefined ? null : (
    <View style={[styles.photo, styles.placeholder]}>
      <Ionicons name="image-outline" size={22} color={colors.borderForm} />
    </View>
  );
  const name = (
    <AppText variant="bodyMedium" style={styles.title} numberOfLines={2}>
      {title}
    </AppText>
  );
  const rest = (
    <>
      {children}
      {status ? <ListStatus {...status} /> : null}
    </>
  );

  if (!onMenuPress) {
    const row = (
      <View style={[styles.row, styles.whole]}>
        {photo}
        <View style={[styles.names, top && styles.top]}>
          {name}
          {rest}
        </View>
        {end}
      </View>
    );
    if (action) {
      return (
        <View style={[styles.card, styles.withAction]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            disabled={busy}
            onPress={onPress}
            style={({ pressed }) => [styles.grow, pressed && styles.pressed]}
          >
            {row}
          </Pressable>
          {action}
        </View>
      );
    }
    if (!onPress) {
      return (
        <View accessible style={styles.card}>
          {row}
        </View>
      );
    }
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        {row}
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Actions for ${title}`}
            disabled={busy}
            onPress={onMenuPress}
            style={({ pressed }) => [styles.menu, pressed && styles.pressed]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
            )}
          </Pressable>
          {tick ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={tick.label}
              accessibilityState={{ checked: tick.checked, disabled: tick.disabled }}
              disabled={busy || tick.disabled}
              onPress={tick.onChange}
              style={({ pressed }) => [styles.menu, pressed && styles.pressed]}
            >
              <Ionicons
                name={tick.checked ? 'checkbox' : 'square-outline'}
                size={24}
                color={tick.disabled ? colors.borderForm : colors.primary}
              />
            </Pressable>
          ) : null}
        </View>
        {photo ? (
          <Pressable accessible={false} importantForAccessibility="no" disabled={busy} onPress={onPress}>
            {photo}
          </Pressable>
        ) : null}
        <View style={[styles.names, top && styles.top]}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onPress}>
            {name}
          </Pressable>
          {rest}
        </View>
        {end}
      </View>
      {note}
    </View>
  );
}

export function ListStatus({ label, tone }: { label: string; tone: ListCardTone }) {
  const { text, background } = TONES[tone];
  return (
    <View style={[styles.status, { backgroundColor: background }]}>
      <AppText variant="caption" style={[styles.strong, { color: text }]} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

/** A small quiet line: the product of an order, the shop, a place. */
export function ListText({ children, lines = 1 }: { children: string; lines?: number }) {
  return (
    <AppText variant="bodySmall" color="textSecondary" numberOfLines={lines}>
      {children}
    </AppText>
  );
}

export interface ListLineProps {
  value: string;
  hint?: string;
  tone?: ListCardTone;
}

/** "₦18,000 · 12 in stock". With onPress a pencil shows and it opens the edit sheet; `label` is read out. */
export function ListLine({
  value,
  hint,
  tone = 'neutral',
  label,
  onPress,
  disabled,
}: ListLineProps & { label?: string; onPress?: () => void; disabled?: boolean }) {
  // The spaces don't break, so "12 in stock" goes to a second line whole.
  const text = (
    <AppText variant="bodyMedium" style={styles.strong} numberOfLines={2}>
      {value}
      {hint ? (
        <AppText variant="bodySmall" style={[{ color: TONES[tone].text }, tone !== 'neutral' && styles.strong]}>
          {`\u00A0· ${hint.replace(/ /g, '\u00A0')}`}
        </AppText>
      ) : null}
      {onPress ? (
        <>
          {'\u00A0\u00A0'}
          <Ionicons name="pencil" size={14} color={colors.primary} />
        </>
      ) : null}
    </AppText>
  );
  if (!onPress) return <View style={styles.line}>{text}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 2, bottom: spacing.sm }}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      {text}
    </Pressable>
  );
}

/** The main figure with small lines under it, on the right. spread: the last line at the bottom. */
export function ListAmount({ value, lines = [], spread = false }: { value: string; lines?: Array<string | undefined>; spread?: boolean }) {
  return (
    <View style={[styles.amount, spread && styles.spread]}>
      <AppText variant="bodyMedium" style={[styles.strong, styles.right]}>
        {value}
      </AppText>
      {lines.filter(Boolean).map((line) => (
        <AppText key={line} variant="caption" color="textSecondary" style={styles.right}>
          {line}
        </AppText>
      ))}
    </View>
  );
}

export function ListSwitch({
  value,
  label,
  onChange,
  disabled,
}: {
  value: boolean;
  label: string;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.switch}>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.borderForm, true: colors.success }}
        thumbColor={colors.surfaceWhite}
        ios_backgroundColor={colors.borderForm}
      />
    </View>
  );
}

/** Why something was refused: one red line, and a button that opens the reasons with what to do next. */
export function ListFix({
  text,
  button,
  title,
  reasons,
  action,
  onAction,
}: {
  text: string;
  button: string;
  title: string;
  reasons: Array<{ title: string; description?: string }>;
  action?: string;
  onAction?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fix}>
      <AppText variant="bodySmall" style={[styles.grow, styles.strong, styles.red]}>
        {text}
      </AppText>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        hitSlop={spacing.xs}
        style={({ pressed }) => [styles.fixButton, pressed && styles.pressed]}
      >
        <AppText variant="bodySmall" style={[styles.strong, styles.red]}>
          {button}
        </AppText>
      </Pressable>
      <BottomSheet backgroundColor={colors.background} visible={open} title={title} onClose={() => setOpen(false)} contentContainerStyle={styles.reasons}>
        {reasons.map((reason) => (
          <View key={reason.title}>
            <AppText variant="bodyMedium" style={styles.strong}>
              {reason.title}
            </AppText>
            {reason.description ? <AppText color="textSecondary">{reason.description}</AppText> : null}
          </View>
        ))}
        {action ? (
          <AppButton
            label={action}
            onPress={() => {
              setOpen(false);
              onAction?.();
            }}
          />
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // A grey outline: the peach one can't be told from the card, so cards ran into each other.
    backgroundColor: colors.surface,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderForm,
    ...shadows.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingRight: spacing.md },
  whole: { paddingLeft: spacing.md },
  withAction: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md },
  pressed: { opacity: 0.7 },
  person: { width: 48, height: 48, borderRadius: radius.pill },
  initials: { backgroundColor: colors.primary, borderWidth: 0 },
  menu: { width: layout.minTouchTarget, height: layout.minTouchTarget, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 60, height: 60, borderRadius: radius.medium, backgroundColor: colors.background },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.45 },
  names: { flex: 1, minWidth: 0 },
  title: { fontWeight: '600', lineHeight: 20 },
  strong: { fontWeight: '600' },
  grow: { flex: 1 },
  red: { color: colors.error },
  line: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 28 },
  status: { alignSelf: 'flex-start', marginTop: spacing.xs, paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill },
  amount: { alignSelf: 'stretch', maxWidth: '50%', alignItems: 'flex-end' },
  spread: { justifyContent: 'space-between' },
  top: { alignSelf: 'flex-start' },
  right: { textAlign: 'right' },
  switch: { minHeight: layout.minTouchTarget, justifyContent: 'center' },
  fix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: 6,
    backgroundColor: colors.errorBg,
    borderBottomLeftRadius: radius.large - 1,
    borderBottomRightRadius: radius.large - 1,
  },
  fixButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.error,
    backgroundColor: colors.background,
  },
  reasons: { gap: spacing.lg, paddingBottom: spacing.lg },
});
