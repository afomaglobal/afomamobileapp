import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../../app/navigation/types';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { KeyboardAwareFormScreen, SelectField, useKeyboardAwareForm } from '../../../components/forms';
import { AppButton } from '../../../components/ui/AppButton';
import { AppCard } from '../../../components/ui/AppCard';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { checkPayoutAccount, getPayoutAccount, getPayoutProviders, savePayoutAccount } from '../api/payoutAccountApi';
import type { PayoutAccountOverview, PayoutMethodType, PayoutProvider } from '../types/payoutAccount';
import { accountLine, findSavedBank, payoutSavedText } from '../utils/payoutAccount';

type Props = NativeStackScreenProps<RootStackParamList, 'PayoutAccount'>;

const METHOD_OPTIONS: Record<PayoutMethodType, string> = {
  bank_account: 'Bank Account',
  mobile_money: 'Mobile Money',
};

/**
 * Set up or change the account payouts go to. Where Korapay knows the holder's name, the seller sees
 * it before saving; elsewhere they type the number twice and add the name.
 * A saved account is shown and filled in, except its number: the server only tells the last 4 digits.
 */
export function PayoutAccountScreen({ navigation }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const formControls = useKeyboardAwareForm(scrollRef);
  const [data, setData] = useState<PayoutAccountOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currency, setCurrency] = useState('');
  const [pickedType, setPickedType] = useState<PayoutMethodType | ''>('');
  const [providers, setProviders] = useState<PayoutProvider[]>([]);
  const [listState, setListState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [listTry, setListTry] = useState(0);
  const [providerCode, setProviderCode] = useState('');
  const [number, setNumber] = useState('');
  const [numberAgain, setNumberAgain] = useState('');
  const [holderName, setHolderName] = useState('');
  const [found, setFound] = useState<{ holderName: string | null; providerName: string; ending: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const overview = await getPayoutAccount();
      setData(overview);
      const saved = overview.account;
      const [only, ...others] = overview.countries;
      setCurrency(
        only && !others.length
          ? only.currency
          : (overview.countries.find((item) => item.currency === saved?.currency)?.currency ?? ''),
      );
      setPickedType(saved?.type ?? '');
      setHolderName(saved?.holderName ?? '');
      setNumber(overview.suggestion?.number ?? '');
    } catch (err) {
      setLoadError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const country = data?.countries.find((item) => item.currency === currency);
  const type = country?.methods.length === 1 ? country.methods[0].type : pickedType;
  const method = country?.methods.find((item) => item.type === type);
  const methodType = method?.type;
  const isBank = methodType === 'bank_account';
  const suggestedBank = data?.suggestion?.bankName;
  const saved = data?.account;
  /** The saved account, while the form is still about the same country and kind of account. */
  const same = saved && saved.currency === currency && saved.type === type ? saved : null;
  const savedProvider = same?.providerName;

  useLayoutEffect(() => {
    if (data) {
      navigation.setOptions({ title: saved ? 'Change Payout Account' : 'Set Up Payout Account' });
    }
  }, [navigation, data, saved]);

  useEffect(() => {
    setProviders([]);
    setProviderCode('');
    if (!methodType) {
      setListState('idle');
      return undefined;
    }
    let current = true;
    setListState('loading');
    getPayoutProviders(currency, methodType)
      .then((rows) => {
        if (!current) return;
        setProviders(rows);
        setListState('ready');
        const mine = savedProvider
          ? rows.find((row) => row.name === savedProvider)
          : methodType === 'bank_account'
            ? findSavedBank(rows, suggestedBank)
            : null;
        if (mine) setProviderCode(mine.code);
      })
      .catch(() => {
        if (current) setListState('error');
      });
    return () => {
      current = false;
    };
  }, [currency, methodType, suggestedBank, savedProvider, listTry]);

  if (!data) {
    return (
      <View style={styles.centered}>
        {loadError ? (
          <ErrorState message={loadError} onAction={() => void load()} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setError(null);
      set(value);
    };

  const submit = async () => {
    if (working.current || !method) return;
    if (!providerCode || !number.trim() || (!method.showsName && (!numberAgain.trim() || !holderName.trim()))) {
      setError('Please fill in every field.');
      return;
    }
    const details = {
      currency,
      type: method.type,
      providerCode,
      number: number.trim(),
      numberAgain: numberAgain.trim(),
      holderName: holderName.trim(),
    };
    working.current = true;
    setBusy(true);
    setError(null);
    try {
      if (method.showsName && !found) {
        setFound(await checkPayoutAccount(details));
        return;
      }
      const next = await savePayoutAccount(details);
      Alert.alert('Payout Account Saved', payoutSavedText(next.account));
      navigation.goBack();
    } catch (err) {
      setFound(null);
      setError(getErrorMessage(err));
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const numberLabel = isBank ? 'Account Number' : 'Mobile Money Number';
  const keyboardType = isBank ? 'number-pad' : 'phone-pad';
  const submitLabel = found
    ? busy
      ? 'Saving...'
      : 'Yes, Save Account'
    : method && !method.showsName
      ? busy
        ? 'Saving...'
        : 'Save Account'
      : busy
        ? 'Checking...'
        : 'Continue';

  return (
    <KeyboardAwareFormScreen
      scrollRef={scrollRef}
      formControls={formControls}
      contentContainerStyle={styles.content}
    >
      {found ? (
        <>
          <AppText variant="bodyMedium" style={styles.title}>
            Is this your account?
          </AppText>
          <AppCard variant="flat" style={styles.found}>
            <AppText variant="h3">{found.holderName}</AppText>
            <AppText variant="bodySmall">
              {found.providerName}, ending {found.ending}
            </AppText>
          </AppCard>
        </>
      ) : (
        <>
          <AppText variant="bodySmall" color="textSecondary">
            {saved
              ? 'Your account is set up. Change it only to be paid somewhere else.'
              : 'You do this once. Every payout goes to this account.'}
          </AppText>
          {saved ? (
            <AppCard variant="flat" style={styles.saved}>
              <AppText variant="caption" color="textSecondary">
                {saved.failed ? "Your last payout didn't reach this account" : 'You are paid into'}
              </AppText>
              <AppText variant="bodyMedium" style={styles.title}>
                {accountLine(saved)}
              </AppText>
              {saved.holderName ? <AppText variant="bodySmall">{saved.holderName}</AppText> : null}
            </AppCard>
          ) : null}
          {saved && !saved.failed ? (
            <AppCard variant="flat" style={styles.warning}>
              <AppText variant="bodySmall" color="warningText">
                After a change, payouts pause for 48 hours. This protects your money if someone else gets into your
                account.
              </AppText>
            </AppCard>
          ) : null}
          <AppCard variant="flat" style={styles.form}>
            {data.countries.length > 1 ? (
              <SelectField
                tone="surface"
                label="Country of Your Account"
                value={currency}
                options={data.countries.map((item) => ({
                  value: item.currency,
                  label: `${item.country} (${item.currency})`,
                }))}
                onChange={(value) => {
                  setError(null);
                  setPickedType('');
                  setCurrency(value);
                }}
              />
            ) : null}
            {country && country.methods.length > 1 ? (
              <SelectField
                tone="surface"
                label="How Do You Want to Be Paid?"
                value={type}
                options={country.methods.map((item) => ({ value: item.type, label: METHOD_OPTIONS[item.type] }))}
                onChange={(value) => {
                  setError(null);
                  setNumber(value === 'bank_account' ? (data.suggestion?.number ?? '') : '');
                  setNumberAgain('');
                  setPickedType(value as PayoutMethodType);
                }}
              />
            ) : null}
            {method ? (
              <>
                {listState === 'error' ? (
                  <ErrorState
                    message={`We couldn't load the list of ${isBank ? 'banks' : 'providers'}.`}
                    onAction={() => setListTry((count) => count + 1)}
                    style={styles.inline}
                  />
                ) : (
                  <SelectField
                    tone="surface"
                    label={isBank ? 'Bank' : 'Mobile Money Provider'}
                    value={providerCode}
                    placeholder={listState === 'loading' ? 'Loading...' : 'Select one'}
                    disabled={listState !== 'ready'}
                    options={providers.map((item) => ({ value: item.code, label: item.name }))}
                    onChange={edit(setProviderCode)}
                    searchable={providers.length > 10}
                  />
                )}
                <AppInput
                  tone="surface"
                  label={numberLabel}
                  value={number}
                  onChangeText={edit(setNumber)}
                  placeholder={same ? `•••• ${same.ending}` : undefined}
                  keyboardType={keyboardType}
                  autoComplete="off"
                />
                {same ? (
                  <AppText variant="caption" color="textSecondary">
                    For your safety we only show the last 4 digits. To change the account, type the full number.
                  </AppText>
                ) : null}
                {method.showsName ? null : (
                  <>
                    <AppInput
                      tone="surface"
                      label={`${numberLabel} Again`}
                      value={numberAgain}
                      onChangeText={edit(setNumberAgain)}
                      keyboardType={keyboardType}
                      autoComplete="off"
                    />
                    <AppText variant="caption" color="textSecondary">
                      We can't check the name on this account, so please type the number twice.
                    </AppText>
                    <AppInput
                      tone="surface"
                      label="Account Holder's Name"
                      value={holderName}
                      onChangeText={edit(setHolderName)}
                      autoCapitalize="words"
                      autoComplete="off"
                      maxLength={100}
                    />
                  </>
                )}
              </>
            ) : null}
          </AppCard>
        </>
      )}

      {error ? <ErrorState message={error} style={styles.inline} /> : null}
      <AppButton
        label={submitLabel}
        loading={busy}
        disabled={!method || listState !== 'ready'}
        onPress={() => void submit()}
        fullWidth
      />
      <AppButton
        label={found ? 'Change Details' : 'Cancel'}
        variant="outline"
        disabled={busy}
        onPress={() => (found ? setFound(null) : navigation.goBack())}
        fullWidth
      />
    </KeyboardAwareFormScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  title: { color: colors.textPrimary, fontWeight: '700' },
  form: { gap: spacing.md },
  saved: { gap: spacing.xs },
  found: { gap: spacing.xs, backgroundColor: colors.successBg },
  warning: { backgroundColor: colors.warningBg },
  inline: { alignSelf: 'stretch', marginHorizontal: 0, marginTop: 0, marginBottom: 0 },
});
