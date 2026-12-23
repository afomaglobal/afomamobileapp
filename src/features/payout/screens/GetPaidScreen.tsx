import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../components/ui/AppButton';
import { AppCard } from '../../../components/ui/AppCard';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import type { RootStackParamList } from '../../../app/navigation/types';
import { getErrorMessage } from '../../../services/api/errors';
import { formatCodeMoney } from '../../../utils/currencyFormat';
import { sendLinkedPayout } from '../api/payoutAccountApi';
import { useGetPaidCommission } from '../hooks/useGetPaidCommission';
import {
  getGetPaidStatusMessage,
  resolveGetPaidUiState,
} from '../utils/getPaidState';
import { parseGetPaidCommissionId } from '../utils/parseGetPaidLink';
import { accountLine, dayAndTime } from '../utils/payoutAccount';
import { isLikelyPayoutAccessToken } from '../utils/payoutAccessToken';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

/** Someone not signed in here signs in on the web get-paid page, with the same link. */
function buildWebGetPaidUrl(params: { token?: string; commissionId?: string } | undefined): string | null {
  const base = getStorefrontBaseUrl().replace(/\/$/, '');
  const token = params?.token?.trim();
  return token ? `${base}/get-paid?token=${encodeURIComponent(token)}` : null;
}

type Props = NativeStackScreenProps<RootStackParamList, 'GetPaid'>;

export function GetPaidScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const linkValue = parseGetPaidCommissionId(route.params);
  // Only the emailed link's signed token opens a payout.
  const commissionId = linkValue && isLikelyPayoutAccessToken(linkValue) ? linkValue : null;
  const { commission, isLoading, error, reload } = useGetPaidCommission(commissionId);

  const uiState = resolveGetPaidUiState(commissionId, commission, isLoading, error);
  const statusMessage = getGetPaidStatusMessage(uiState, error);
  const { account, yours, payout } = commission ?? {};
  const amount = payout?.amount ? formatCodeMoney(payout.amount, payout.currency) : '';
  const [isSending, setIsSending] = useState(false);
  const sending = useRef(false); // a fast double tap comes before the button is disabled
  const webGetPaidUrl = buildWebGetPaidUrl(route.params);

  const handleChoosePayoutMethod = () => {
    if (!webGetPaidUrl) return;
    void WebBrowser.openBrowserAsync(webGetPaidUrl).catch(() => undefined);
  };

  // Back from setting up the account: show it.
  const openedSetup = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (openedSetup.current) {
        openedSetup.current = false;
        void reload();
      }
    }, [reload]),
  );

  const handleSetUp = () => {
    openedSetup.current = true;
    navigation.navigate('PayoutAccount');
  };

  const handleSend = async () => {
    if (sending.current || !commissionId) return;
    sending.current = true;
    setIsSending(true);
    try {
      await sendLinkedPayout(commissionId);
    } catch (err) {
      Alert.alert('Payout Not Sent', getErrorMessage(err));
    } finally {
      await reload();
      sending.current = false;
      setIsSending(false);
    }
  };

  const handleClose = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate('Shopping', {
      screen: 'MainTabs',
      params: { screen: 'MarketplaceTab' },
    });
  };

  const renderBody = () => {
    if (uiState === 'loading') {
      return (
        <View style={styles.centeredContent}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText variant="bodySmall" color="textSecondary">
            Loading payout details...
          </AppText>
        </View>
      );
    }

    if (uiState !== 'contact_support' && uiState !== 'actionable') {
      return (
        <View style={styles.statusContent}>
          <AppText variant="h2" style={styles.statusTitle}>
            {statusMessage.title}
          </AppText>
          <AppText variant="body" color="textSecondary" style={styles.statusBody}>
            {statusMessage.body}
          </AppText>
        </View>
      );
    }

    if (uiState === 'contact_support') {
      return (
        <View style={styles.statusContent}>
          <AppText variant="h2" style={styles.statusTitle}>
            {statusMessage.title}
          </AppText>
          <ErrorState message={error ?? statusMessage.body} onAction={() => void reload()} />
        </View>
      );
    }

    return (
      <View style={styles.actionableContent}>
        <AppText variant="h3" style={styles.actionableTitle}>
          Get Paid
        </AppText>
        <AppText variant="body" color="textSecondary">
          {account
            ? 'Check your account, then send your money.'
            : yours
              ? 'Set up your payout account once. Later payouts can then arrive without a link.'
              : 'Sign in on our website to set up your payout account. This keeps your money safe if someone else gets your link.'}
        </AppText>

        {amount ? (
          <AppCard variant="muted">
            <AppText variant="bodySmall" color="textSecondary">
              You will receive
            </AppText>
            <AppText variant="h3">{amount}</AppText>
          </AppCard>
        ) : null}

        {account ? (
          <>
            <AppCard variant="muted">
              <AppText variant="bodyMedium" style={styles.readyLabel}>
                Your Payout Account
              </AppText>
              <AppText variant="bodySmall" color="textSecondary">
                {accountLine(account)}
              </AppText>
              {account.holdUntil || account.failed ? (
                <AppText variant="bodySmall" color="warningText" style={styles.accountNote}>
                  {account.holdUntil
                    ? `You changed this account lately. To keep your money safe, you can collect it from ${dayAndTime(account.holdUntil)}.`
                    : "The last transfer to this account didn't arrive. Please check it, and change it if something is wrong."}
                </AppText>
              ) : null}
            </AppCard>
            <AppButton
              label={isSending ? 'Sending...' : amount && payout?.currency === account.currency ? `Send ${amount}` : 'Send My Money'}
              loading={isSending}
              disabled={Boolean(account.holdUntil)}
              onPress={() => void handleSend()}
              fullWidth
            />
          </>
        ) : null}

        {yours ? (
          <AppButton
            label={account ? 'Change Account' : 'Set Up Payout Account'}
            variant={account ? 'outline' : 'primary'}
            disabled={isSending}
            onPress={handleSetUp}
            fullWidth
          />
        ) : webGetPaidUrl ? (
          <AppButton
            label={account ? 'Sign In to Change Account' : 'Sign In'}
            variant={account ? 'outline' : 'primary'}
            disabled={isSending}
            onPress={handleChoosePayoutMethod}
            fullWidth
          />
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={handleClose} style={styles.closeButton}>
          <AppText variant="bodyMedium" color="textLink">
            Close
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {renderBody()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  closeButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  centeredContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing['3xl'],
  },
  statusContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing['3xl'],
  },
  statusTitle: {
    color: colors.textPrimary,
    textAlign: 'center',
  },
  statusBody: {
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 360,
  },
  actionableContent: {
    gap: spacing.lg,
    paddingTop: spacing.md,
  },
  actionableTitle: {
    color: colors.textPrimary,
    textAlign: 'center',
  },
  accountNote: {
    marginTop: spacing.xs,
  },
  readyLabel: {
    color: colors.textPrimary,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
});
