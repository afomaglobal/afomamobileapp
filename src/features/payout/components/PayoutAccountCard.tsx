import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../components/ui/AppButton';
import { AppCard } from '../../../components/ui/AppCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { collectPayouts, getPayoutAccount } from '../api/payoutAccountApi';
import type { PayoutAccountOverview } from '../types/payoutAccount';
import { accountLine, collectTotal, payoutAccountText } from '../utils/payoutAccount';

interface PayoutAccountCardProps {
  /** After money was sent: reload what the screen shows. */
  onPaid?: () => void;
}

/** Where the signed-in person is paid, and the money waiting for them. */
export function PayoutAccountCard({ onPaid }: PayoutAccountCardProps) {
  const navigation = useNavigation();
  const [data, setData] = useState<PayoutAccountOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const busy = useRef(false); // a fast double tap comes before the button is disabled

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getPayoutAccount());
    } catch {
      setFailed(true);
    }
  }, []);

  // Also when coming back from the setup screen.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const collect = async () => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setCollecting(true);
    try {
      const { left, message } = await collectPayouts();
      Alert.alert(
        'Your Money Is on the Way',
        left && message ? `One part could not be sent: ${message}` : "We'll email you when it arrives.",
      );
      onPaid?.();
    } catch (error) {
      Alert.alert('Payout Not Sent', getErrorMessage(error));
    } finally {
      await load();
      busy.current = false;
      setCollecting(false);
    }
  };

  if (!data) {
    return failed ? (
      <ErrorState message="We couldn't load your payout account." onAction={() => void load()} style={styles.error} />
    ) : (
      <AppCard variant="flat" style={styles.card}>
        <AppText variant="label">Payout Account</AppText>
        <AppText variant="bodySmall" color="textSecondary">
          Loading...
        </AppText>
      </AppCard>
    );
  }

  const { account, automatic } = data;
  const waiting = collectTotal(data.toCollect);
  const needsAttention = account ? account.failed : automatic;

  return (
    <AppCard variant="flat" style={[styles.card, needsAttention && styles.attention]}>
      <AppText variant="label">{account ? accountLine(account) : 'Payout Account'}</AppText>
      {account?.holderName ? <AppText variant="bodySmall">{account.holderName}</AppText> : null}
      <AppText variant="bodySmall" color="textSecondary">
        {payoutAccountText(data)}
      </AppText>
      {waiting ? (
        <AppText variant="bodySmall" style={styles.waiting}>
          {waiting} is ready to collect.
        </AppText>
      ) : null}
      <View style={styles.actions}>
        {waiting && account ? (
          <AppButton
            label={collecting ? 'Sending...' : 'Collect Money'}
            loading={collecting}
            disabled={Boolean(account.holdUntil)}
            onPress={() => void collect()}
            fullWidth
          />
        ) : null}
        <AppButton
          label={account ? 'Change Account' : 'Set Up Payout Account'}
          variant={account ? 'outline' : 'primary'}
          disabled={collecting}
          onPress={() => navigation.navigate('PayoutAccount')}
          fullWidth
        />
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  attention: { backgroundColor: colors.warningBg },
  waiting: { fontWeight: '700', color: colors.textPrimary },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
  error: { marginHorizontal: 0, marginTop: 0 },
});
