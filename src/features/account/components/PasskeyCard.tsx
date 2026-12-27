import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { loadPasskeys, removePasskey, type Passkey } from '../../auth/api/passkeyApi';
import { arePasskeysAvailable } from '../../auth/utils/passkeys';
import { InfoCard, OrderButton } from '../../orders/components/OrderCards';
import { AddPasskeySheet } from './AddPasskeySheet';

const day = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Account Details: the signed-in person's passkeys. */
export function PasskeyCard() {
  const [canAdd] = useState(arePasskeysAvailable);
  const [passkeys, setPasskeys] = useState<Passkey[] | null | undefined>(undefined); // undefined: loading, null: failed
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setPasskeys(undefined);
    try {
      setPasskeys(await loadPasskeys());
    } catch {
      setPasskeys(null);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: string) => {
    setBusy(true);
    try {
      setPasskeys(await removePasskey(id));
    } catch (error) {
      Alert.alert('Passkey Not Removed', getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const confirmRemove = ({ id, name }: Passkey) =>
    Alert.alert('Remove Passkey?', `"${name}" will no longer sign in to AFOMA. You can also delete it in your phone's password settings.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove Passkey',
        style: 'destructive',
        onPress: () => void remove(id),
      },
    ]);

  // An app without the native part can still show and remove the ones added elsewhere.
  if (!canAdd && !passkeys?.length) {
    return null;
  }
  return (
    <InfoCard icon="finger-print-outline" title="Passkeys">
      <AppText variant="bodySmall">
        {passkeys === undefined
          ? 'Loading...'
          : passkeys === null
            ? "We couldn't load your passkeys."
            : 'Sign in with your fingerprint, face or screen lock, without waiting for a code.'}
      </AppText>
      {passkeys?.map((passkey) => (
        <View key={passkey.id} style={styles.row}>
          <View style={styles.name}>
            <AppText variant="bodyMedium" color="textPrimary">
              {passkey.name}
            </AppText>
            <AppText variant="bodySmall">
              {passkey.lastUsedAt ? `Last used ${day(passkey.lastUsedAt)}` : `Added ${day(passkey.createdAt)}`}
            </AppText>
          </View>
          <OrderButton
            label="Remove"
            kind="danger"
            disabled={busy}
            accessibilityLabel={`Remove ${passkey.name}`}
            onPress={() => confirmRemove(passkey)}
          />
        </View>
      ))}
      {passkeys === null ? <OrderButton label="Try Again" onPress={() => void load()} /> : null}
      {passkeys && canAdd ? (
        <OrderButton label="Add Passkey" disabled={busy} onPress={() => setAdding(true)} />
      ) : null}
      {adding ? (
        <AddPasskeySheet
          onClose={() => setAdding(false)}
          onAdded={(now) => {
            setAdding(false);
            setPasskeys(now);
          }}
        />
      ) : null}
    </InfoCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { flex: 1, minWidth: 0 },
});
