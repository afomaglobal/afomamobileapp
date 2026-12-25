import { StyleSheet, View } from 'react-native';

import { ListStatus } from '../../../../components/list/ListCard';
import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, spacing } from '../../../../design-system';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import type { ReleasePayee } from '../types/payoutRelease';
import { whereTo } from '../utils/payoutRelease';
import { PAYEE_LABEL, releaseStatus } from '../utils/payoutReleaseList';

/** Everything about one payout: the list only shows what matters. */
export function ReleasePayeeSheet({ person, onClose }: { person: ReleasePayee | null; onClose: () => void }) {
  if (!person) return null;
  const facts = [
    ['Payee gets', formatCodeMoney(person.amount, person.currency)],
    ['Goes to', whereTo(person)],
    ['Payee', PAYEE_LABEL[person.type]],
    ['Email', person.email || '—'],
    ...person.orders.map((o) => [
      o.orderNo ? `Order ${o.orderNo}` : o.title || 'Seller reward',
      formatCodeMoney(o.amount, o.currency),
    ]),
  ];
  return (
    <BottomSheet visible title={person.name} onClose={onClose} backgroundColor={colors.background} contentContainerStyle={styles.sheet}>
      <ListStatus {...releaseStatus(person)} />
      {person.warnings.map((warning) => (
        <AppText key={warning} variant="bodySmall" color="warningText" style={styles.strong}>
          {warning}
        </AppText>
      ))}
      <View>
        {facts.map(([label, value], i) => (
          <View key={`${label}-${i}`} style={[styles.fact, i > 0 && styles.line]}>
            <AppText variant="bodySmall" color="textSecondary" style={styles.label}>
              {label}
            </AppText>
            <AppText variant="bodySmall" style={[styles.value, i === 0 && styles.strong]}>
              {value}
            </AppText>
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.sm, paddingBottom: spacing.lg },
  strong: { fontWeight: '600' },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingVertical: spacing.md },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  label: { flexShrink: 1 },
  value: { flex: 1, textAlign: 'right' },
});
