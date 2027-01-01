import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { getSellerPayout } from '../../../payout/api/payoutAccountApi';
import type { PayoutAccount } from '../../../payout/types/payoutAccount';
import { accountLine, sellerPayoutText } from '../../../payout/utils/payoutAccount';
import type { AdminSellerListItem } from '../types/adminSellerManagement';

interface AdminSellerPayoutProps {
  sellerId: string;
  seller?: AdminSellerListItem | null;
  /** The bank details AFOMA pays by hand to: only where payouts aren't automatic. */
  children: ReactNode;
}

/** How a seller is paid. Where payouts are automatic only the seller can set up the account, so an admin just sees it. */
export function AdminSellerPayout({ sellerId, seller, children }: AdminSellerPayoutProps) {
  const [payout, setPayout] = useState<{ automatic: boolean; account: PayoutAccount | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(() => {
    let current = true;
    setProblem(null);
    getSellerPayout(sellerId).then(
      (found) => current && setPayout(found),
      (error) => current && setProblem(getErrorMessage(error)),
    );
    return () => {
      current = false;
    };
  }, [sellerId]);
  useFocusEffect(load);

  if (!payout) {
    return problem ? (
      <ErrorState message={problem} onAction={() => void load()} style={styles.error} />
    ) : (
      <ActivityIndicator color={colors.primary} accessibilityLabel="Loading payout details" />
    );
  }

  const { account, automatic } = payout;
  if (!automatic && !account) return <>{children}</>;

  return (
    <View style={styles.content}>
      <AppCard variant="flat" style={[styles.card, (!account || account.failed) && styles.attention]}>
        <AppText variant="label">{account ? accountLine(account) : 'No payout account yet'}</AppText>
        {account?.holderName ? <AppText variant="bodySmall">{account.holderName}</AppText> : null}
        <AppText variant="bodySmall" color="textSecondary">
          {sellerPayoutText(account)}
        </AppText>
      </AppCard>
      {!account && seller?.paymentInfo?.[0]?.accountNumber ? (
        <AppText variant="bodySmall" color="textSecondary">
          The bank details on their profile are from before. Payouts don't use them.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  card: { gap: spacing.sm },
  attention: { backgroundColor: colors.warningBg },
  error: { marginHorizontal: 0, marginTop: 0 },
});
