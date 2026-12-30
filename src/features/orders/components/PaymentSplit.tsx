import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { moneyFigures, type OrderSplit } from '../../admin/utils/adminMoney';

/** One colour per shop, in the order of the screen; a sixth shop starts again. The names say it too. Same as on the website. */
const SHOP_COLORS = [colors.primary, colors.sale, colors.success, colors.brandBlue, colors.warning];
const FEE_COLOR = colors.borderForm;
export const shopColor = (index: number): string => SHOP_COLORS[index % SHOP_COLORS.length];

export function ShopDot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

function Part({ icon, label, amount }: { icon: 'bag-outline' | 'car-outline'; label: string; amount: string }) {
  return (
    <View style={styles.part} accessible accessibilityLabel={`${label} ${amount}`}>
      <Ionicons name={icon} size={15} color={colors.textSecondary} />
      <AppText variant="bodySmall" color="textSecondary">
        {amount}
      </AppText>
    </View>
  );
}

interface RowProps {
  color: string;
  name: string;
  total: string;
  note?: string;
  parts?: { items: string; shipping: string };
}

function Row({ color, name, total, note, parts }: RowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.dotLine}>
        <ShopDot color={color} />
      </View>
      <View style={styles.words}>
        <AppText variant="bodySmall" color="textPrimary">
          {name}
        </AppText>
        {note ? <AppText variant="caption">{note}</AppText> : null}
        {parts ? (
          <View style={styles.parts}>
            <Part icon="bag-outline" label="Items" amount={parts.items} />
            <Part icon="car-outline" label="Shipping" amount={parts.shipping} />
          </View>
        ) : null}
      </View>
      <AppText variant="bodySmall" color="textPrimary" style={styles.strong}>
        {total}
      </AppText>
    </View>
  );
}

/** What the buyer paid as one bar, a colour for each shop, and under it a line per shop. total, inCad: money as shown. */
export function PaymentSplit({ split: { shops, fee }, total, inCad }: { split: OrderSplit; total: string; inCad: string }) {
  const figure = moneyFigures([fee, ...shops.flatMap(({ items, shipping }) => [items, shipping ?? 0])]);
  const pieces = [...shops.map((shop, i) => ({ amount: shop.total, color: shopColor(i) })), { amount: fee, color: FEE_COLOR }].filter(
    ({ amount }) => amount > 0,
  );
  return (
    <View>
      <AppText variant="bodySmall">Buyer paid</AppText>
      <View style={styles.total}>
        <AppText variant="h3" color="textPrimary">
          {total}
        </AppText>
        {inCad ? <AppText variant="bodySmall">{inCad}</AppText> : null}
      </View>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {pieces.map(({ amount, color }, i) => (
          <View key={i} style={[styles.piece, { flexGrow: amount, backgroundColor: color }]} />
        ))}
      </View>
      {shops.map(({ id, name, listed, items, shipping, total: shopTotal }, i) => (
        <Row
          key={id}
          color={shopColor(i)}
          name={name}
          total={figure(shopTotal)}
          note={listed ? `Seller's price: ${listed}` : undefined}
          parts={{ items: figure(items), shipping: shipping === null ? 'None' : shipping > 0 ? figure(shipping) : 'Free' }}
        />
      ))}
      {fee > 0 ? <Row color={FEE_COLOR} name="Service fee" total={figure(fee)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 3 },
  // As high as the name's first line.
  dotLine: { height: 18, justifyContent: 'center' },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.md },
  bar: { flexDirection: 'row', height: 20, gap: 3, marginVertical: spacing.md },
  piece: { flexBasis: 0, minWidth: 6, borderRadius: 4 },
  row: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  words: { flex: 1, minWidth: 0, gap: spacing.xs },
  parts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
  part: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  strong: { fontWeight: '600' },
});
