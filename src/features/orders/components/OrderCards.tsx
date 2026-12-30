import { Children, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { ListStatus } from '../../../components/list/ListCard';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { colors, layout, radius, shadows, spacing } from '../../../design-system';
import type { CartLineItem } from '../../../services/types/cart';
import { getProductDisplayName, getProductImageUrl } from '../../products/utils/productDisplay';
import { findCartVariation } from '../../products/utils/productVariations';
import {
  ServiceAppointmentDetails,
  type ServiceAppointmentDetailsProps,
} from '../../services/components/ServiceAppointmentDetails';
import { DELIVERY_CLOSED_LABEL, closedWithoutAnswer } from '../utils/deliveryCheck';
import { formatOrderDateShort, formatOrderDisplayId } from '../utils/orderDisplay';
import { deliveryOf, itemState, type OrderProgress, type PageOrder } from '../utils/orderProgress';
import { getChangedBy } from '../utils/orderStatus';

/**
 * The pieces every order screen is made of: the buyer's, the seller's and the admin's. The website has
 * the same (components/orders/OrderParts.jsx).
 */
type IconName = keyof typeof Ionicons.glyphMap;

/** main: the one thing to do. quiet: everything else. danger: can't be taken back. */
export function OrderButton({
  label,
  kind = 'quiet',
  onPress,
  loading = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  kind?: 'main' | 'quiet' | 'danger' | 'dangerMain';
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <AppButton
      label={label}
      variant={kind === 'main' || kind === 'dangerMain' ? 'primary' : 'outline'}
      onPress={onPress}
      loading={loading}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.button, !disabled && BUTTONS[kind]]}
      labelStyle={[styles.buttonLabel, kind === 'danger' && !disabled && styles.red]}
    />
  );
}

/** Buttons side by side, equally wide. An odd last one fills its row. */
export function ButtonRow({ children }: { children: ReactNode }) {
  const items = Children.toArray(children);
  return items.length ? (
    <View style={styles.buttonRow}>
      {items.map((child, i) => (
        <View key={i} style={styles.buttonCell}>
          {child}
        </View>
      ))}
    </View>
  ) : null;
}

/** The whole screen: its cards, or what shows before the order is there. */
export function OrderPage({
  ready,
  error,
  isNotFound,
  isRefreshing,
  onRefresh,
  children,
  ...scroll
}: {
  ready: boolean;
  error: string | null;
  isNotFound: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
} & Omit<ScrollViewProps, 'children'>) {
  const insets = useSafeAreaInsets();
  if (!ready) {
    return (
      <View style={[styles.waiting, { paddingBottom: insets.bottom }]}>
        {error ? (
          <ErrorState message={isNotFound ? "We couldn't find this order." : error} onAction={onRefresh} />
        ) : (
          <>
            <ActivityIndicator size="small" color={colors.primary} />
            <AppText variant="bodySmall">Loading order...</AppText>
          </>
        )}
      </View>
    );
  }
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      {...scroll}
    >
      {error ? <ErrorState message={error} onAction={onRefresh} /> : null}
      {children}
    </ScrollView>
  );
}

/** Number, date and size of the order, with its buttons (`children`) under it. */
export function OrderTitle({
  order,
  facts = [],
  children,
}: {
  order: PageOrder;
  facts?: Array<string | false | undefined>;
  children?: ReactNode;
}) {
  const count = (order.cart ?? []).reduce((sum, line) => sum + (Number(line.orderQuantiy) || 1), 0);
  return (
    <View style={styles.titleBlock}>
      <View>
        <AppText variant="h2" accessibilityRole="header">
          Order {formatOrderDisplayId(order)}
        </AppText>
        <AppText variant="bodySmall">
          {[order.createdAt && `Ordered ${formatOrderDateShort(order.createdAt)}`, plural(count, 'item'), ...facts]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </View>
      {children}
    </View>
  );
}

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

export function ProgressCard({ order, progress: { title, note, steps } }: { order: PageOrder; progress: OrderProgress }) {
  const closed = closedWithoutAnswer(order);
  const by = getChangedBy(order);
  const next = steps ? steps.findIndex((step) => !step.done) : -1;
  return (
    <View style={styles.card}>
      <View>
        <AppText variant="h3" accessibilityRole="header">
          {closed ? DELIVERY_CLOSED_LABEL : title}
        </AppText>
        {closed ? null : <AppText variant="bodySmall">{note}</AppText>}
        {by ? <AppText variant="bodySmall">{by}</AppText> : null}
      </View>
      {steps ? (
        <View style={styles.steps}>
          {steps.map(({ label, date, done }, i) => (
            <View
              key={label}
              style={styles.step}
              accessible
              accessibilityLabel={`${label}, ${done ? 'done' : 'not yet'}${date ? `, ${date}` : ''}`}
            >
              <View style={styles.track}>
                <View style={[styles.line, i > 0 && (done ? styles.lineDone : styles.lineLeft)]} />
                <View style={[styles.circle, done ? styles.circleDone : i === next && styles.circleNext]}>
                  {done ? (
                    <Ionicons name="checkmark" size={16} color={colors.textInverse} />
                  ) : (
                    <AppText variant="caption" color={i === next ? 'primary' : 'textSecondary'} style={styles.strong}>
                      {i + 1}
                    </AppText>
                  )}
                </View>
                <View style={[styles.line, i < steps.length - 1 && (steps[i + 1].done ? styles.lineDone : styles.lineLeft)]} />
              </View>
              <AppText variant="caption" color={done ? 'textPrimary' : 'textSecondary'} style={[styles.center, done && styles.strong]}>
                {label}
              </AppText>
              {date ? (
                <AppText variant="caption" style={styles.center}>
                  {date}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function CardTitle({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.cardTitle}>
      <View style={styles.iconBox}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <AppText variant="bodyMedium" style={[styles.strong, styles.grow]} accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
}

export function InfoCard({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <CardTitle icon={icon} title={title} />
      {children}
    </View>
  );
}

/** What a screen says about one item. unit, total: money as shown. */
export interface ItemView {
  unit: string;
  total: string;
  /** Under the total. */
  subTotal?: string;
  facts?: Array<string | false | undefined>;
  /** For a booked service. */
  appointment?: Omit<ServiceAppointmentDetailsProps, 'line'>;
  action?: ReactNode;
}

function Item({
  line,
  order,
  view: { unit, total, subTotal, facts = [], appointment, action },
}: {
  line: CartLineItem;
  order: PageOrder;
  view: ItemView;
}) {
  const [broken, setBroken] = useState(false);
  const product = line.productData;
  const chosen = product && line.selectedVariations?.length ? findCartVariation(product, line.selectedVariations)?.image : undefined;
  const photo = (typeof chosen === 'string' ? chosen : chosen?.imageUrl) || (product && getProductImageUrl(product));
  const options = (line.selectedVariations ?? []).map((v) => v.attributeValue).filter(Boolean).join(', ');
  const { label, tone } = itemState(line, order);
  const by = getChangedBy(product);
  return (
    <View style={styles.item}>
      <View style={styles.itemRow}>
        {photo && !broken ? (
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" onError={() => setBroken(true)} />
        ) : (
          <View style={[styles.photo, styles.noPhoto]}>
            <Ionicons name="image-outline" size={24} color={colors.primary} />
          </View>
        )}
        <View style={styles.grow}>
          <AppText variant="bodyMedium" style={styles.strong}>
            {product ? getProductDisplayName(product) : 'Item'}
          </AppText>
          <AppText variant="bodySmall">
            {options ? `${options} · ` : ''}
            {Number(line.orderQuantiy) || 1} × {unit}
          </AppText>
          {facts.map((fact) =>
            fact ? (
              <AppText key={fact} variant="bodySmall">
                {fact}
              </AppText>
            ) : null,
          )}
        </View>
      </View>
      <ServiceAppointmentDetails line={line} {...appointment} />
      <View style={styles.itemFoot}>
        <View style={styles.shrink}>
          <ListStatus label={label} tone={tone} />
          {by ? <AppText variant="caption">{by}</AppText> : null}
        </View>
        <View style={styles.amounts}>
          <AppText variant="bodyMedium" style={styles.strong}>
            {total}
          </AppText>
          {subTotal ? <AppText variant="caption">{subTotal}</AppText> : null}
        </View>
      </View>
      {action}
    </View>
  );
}

async function copyNumber(number: string) {
  await Clipboard.setStringAsync(number);
  Alert.alert('Copied', 'Tracking number copied.');
}

/** The items of one shop, how they travel, and what can be done with the parcel (`children`). */
export function ItemsCard({
  title,
  icon = 'storefront-outline',
  lines,
  order,
  viewOf,
  shipping,
  children,
}: {
  title: string;
  icon?: IconName;
  lines: CartLineItem[];
  order: PageOrder;
  viewOf: (line: CartLineItem) => ItemView;
  /** What the buyer paid for this parcel. */
  shipping?: string;
  children?: ReactNode;
}) {
  const { carrier, numbers } = deliveryOf(lines);
  return (
    <InfoCard icon={icon} title={title}>
      {carrier || numbers.length ? (
        <View>
          {carrier ? <AppText variant="bodySmall">Delivery: {[carrier, shipping].filter(Boolean).join(' · ')}</AppText> : null}
          {numbers.map((number) => (
            <Pressable
              key={number}
              accessibilityRole="button"
              accessibilityLabel={`Copy Tracking Number ${number}`}
              onPress={() => void copyNumber(number)}
              style={({ pressed }) => [styles.tracking, pressed && styles.pressed]}
            >
              <AppText variant="bodySmall" style={styles.shrink}>
                Tracking number:{' '}
                <AppText variant="bodySmall" color="textPrimary" style={styles.strong}>
                  {number}
                </AppText>
              </AppText>
              <Ionicons name="copy-outline" size={18} color={colors.primary} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {lines.map((line, i) => (
        <Item key={i} line={line} order={order} view={viewOf(line)} />
      ))}
      {children}
    </InfoCard>
  );
}

/** rows: a label and its amounts, in one or two columns named by `heads`. parts: what the last row is made of. The total stands under a line. */
export function MoneyRows({ rows, parts = [], total, heads }: { rows: string[][]; parts?: string[][]; total: string[]; heads?: string[] }) {
  const row = ([label, ...amounts]: string[], look: 'head' | 'row' | 'part' | 'total') => (
    <View key={label || look} style={[styles.moneyRow, look === 'part' && styles.moneyPart, look === 'total' && styles.moneyTotal]}>
      <AppText variant={look === 'total' ? 'bodyMedium' : look === 'part' ? 'caption' : 'bodySmall'} color={look === 'part' ? 'textSecondary' : 'textPrimary'} style={[styles.grow, look === 'total' && styles.strong]}>
        {label}
      </AppText>
      {amounts.map((amount, i) => (
        <AppText
          key={i}
          variant={look === 'head' || look === 'part' ? 'caption' : look === 'total' && amounts.length === 1 ? 'bodyMedium' : 'bodySmall'}
          color={look === 'head' || look === 'part' ? 'textSecondary' : 'textPrimary'}
          style={[styles.right, amounts.length > 1 && styles.column, look === 'total' && styles.strong]}
        >
          {amount}
        </AppText>
      ))}
    </View>
  );
  return (
    <View style={styles.money}>
      {heads ? row(['', ...heads], 'head') : null}
      {rows.map((cells) => row(cells, 'row'))}
      {parts.map((cells) => row(cells, 'part'))}
      {row(['Total', ...total], 'total')}
    </View>
  );
}

/** An email address or phone number that opens the phone's own app. */
export function ContactLine({ text, url }: { text: string; url: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      style={({ pressed }) => [styles.contact, pressed && styles.pressed]}
    >
      <AppText variant="bodySmall" color="textLink" style={styles.underlined}>
        {text}
      </AppText>
    </Pressable>
  );
}

export function AddressCard({ lines, approximate = false }: { lines: string[]; approximate?: boolean }) {
  return (
    <InfoCard icon="location-outline" title="Delivery Address">
      <View>
        {lines.map((text, i) => (
          <AppText key={i} variant="bodySmall" color={i ? 'textSecondary' : 'textPrimary'} style={!i && styles.strong}>
            {text}
          </AppText>
        ))}
      </View>
      {approximate ? (
        <AppText variant="bodySmall" color="error">
          Approximate location: the exact street wasn't found on the map. Confirm the address with the customer before
          dispatch.
        </AppText>
      ) : null}
    </InfoCard>
  );
}

const BUTTONS = StyleSheet.create({
  main: {},
  quiet: { backgroundColor: colors.background },
  danger: { backgroundColor: colors.background, borderColor: colors.error },
  dangerMain: { backgroundColor: colors.error, borderColor: colors.error },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Not wider than reads well on a tablet.
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: spacing.md, gap: spacing.md },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg, backgroundColor: colors.background },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  button: { paddingHorizontal: spacing.sm, borderRadius: radius.medium },
  buttonLabel: { textAlign: 'center' },
  red: { color: colors.error },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  buttonCell: { flexGrow: 1, flexBasis: '45%' },
  titleBlock: { gap: spacing.md, paddingVertical: spacing.xs },
  steps: { flexDirection: 'row', marginHorizontal: -spacing.sm },
  step: { flex: 1, alignItems: 'center' },
  track: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', marginBottom: spacing.xs },
  line: { flex: 1, height: 2 },
  lineDone: { backgroundColor: colors.primary },
  lineLeft: { backgroundColor: colors.border },
  circle: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  circleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  circleNext: { borderColor: colors.primary },
  center: { textAlign: 'center' },
  strong: { fontWeight: '600' },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: { width: 36, height: 36, borderRadius: radius.medium, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  tracking: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchTarget },
  item: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  itemRow: { flexDirection: 'row', gap: spacing.md },
  photo: { width: 64, height: 64, borderRadius: radius.medium, backgroundColor: colors.border },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  itemFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  amounts: { alignItems: 'flex-end' },
  money: { gap: spacing.sm },
  moneyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  moneyPart: { paddingLeft: spacing.sm, borderLeftWidth: 2, borderLeftColor: colors.border },
  moneyTotal: { marginTop: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  right: { textAlign: 'right' },
  // Fixed, so both currencies line up in every row.
  column: { width: 98 },
  contact: { minHeight: layout.minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  underlined: { textDecorationLine: 'underline' },
});
