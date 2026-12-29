import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { spacing } from '../../../design-system';
import { ApiError, getErrorMessage } from '../../../services/api/errors';
import { sendPasskeyCode, type Passkey } from '../../auth/api/passkeyApi';
import { AuthErrorText, OtpInput } from '../../auth/components/AuthForm';
import { useOtpResendCooldown } from '../../auth/hooks/useOtpResendCooldown';
import { isCompleteOtp } from '../../auth/utils/otp';
import { addPasskey } from '../../auth/utils/passkeys';
import { OrderButton } from '../../orders/components/OrderCards';

const isWrongCode = (error: unknown) => error instanceof ApiError && error.data?.status === 'PASSKEY_CODE';

/** Adding a passkey: the code we email, then the phone's own sheet. Shown only while it is open, so it starts fresh. */
export function AddPasskeySheet({ onClose, onAdded }: { onClose: () => void; onAdded: (passkeys: Passkey[]) => void }) {
  const [sentTo, setSentTo] = useState<{ otpToken: string; email: string } | null>(null);
  const [sending, setSending] = useState(true);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [wrongCode, setWrongCode] = useState(false);
  /** Not a problem: a new code was sent, or the phone's sheet was closed. */
  const [notice, setNotice] = useState<string | null>(null);
  const { secondsRemaining, canResend, restartCooldown } = useOtpResendCooldown(Boolean(sentTo));
  const open = useRef(true);

  /** True when a code was sent. */
  const send = useCallback(async (again = false) => {
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const answer = await sendPasskeyCode();
      if (open.current) {
        setSentTo(answer);
        setCode('');
        setWrongCode(false);
        if (again) {
          setNotice('We sent you a new code.');
        }
      }
      return open.current;
    } catch (problem) {
      if (open.current) {
        setError(getErrorMessage(problem));
      }
      return false;
    } finally {
      if (open.current) {
        setSending(false);
      }
    }
  }, []);
  useEffect(() => {
    open.current = true;
    void send();
    return () => {
      open.current = false;
    };
  }, [send]);

  const add = async (otp: string) => {
    if (!sentTo || adding || sending || !isCompleteOtp(otp)) {
      return;
    }
    setAdding(true);
    setError(null);
    setNotice(null);
    setWrongCode(false);
    try {
      const passkeys = await addPasskey(otp, sentTo.otpToken);
      if (passkeys) {
        onAdded(passkeys);
        return;
      }
      setNotice('No passkey was added. Press Add Passkey to try again.');
    } catch (problem) {
      setError(getErrorMessage(problem));
      if (isWrongCode(problem)) {
        setWrongCode(true);
        setCode('');
      }
    }
    setAdding(false);
  };
  const resend = async () => {
    if (await send(true)) {
      restartCooldown();
    }
  };
  const close = () => {
    if (!adding) {
      onClose();
    }
  };

  return (
    <BottomSheet
      visible
      onClose={close}
      title="Add Passkey"
      withFields
      footer={
        <View style={styles.footer}>
          {sentTo ? (
            <OrderButton
              label="Add Passkey"
              kind="main"
              loading={adding}
              disabled={sending || !isCompleteOtp(code)}
              onPress={() => void add(code)}
            />
          ) : (
            <OrderButton label="Try Again" kind="main" loading={sending} onPress={() => void send()} />
          )}
        </View>
      }
    >
      <View style={styles.body}>
        <AppText variant="bodyMedium">
          {sentTo
            ? `To keep your account safe, enter the 6-digit code we sent to ${sentTo.email}.`
            : 'To keep your account safe, we email you a code first.'}
        </AppText>
        {sentTo ? (
          <OtpInput
            value={code}
            onChange={(value) => {
              setCode(value);
              if (value) {
                setError(null);
                setWrongCode(false);
              }
            }}
            onComplete={(value) => void add(value)}
            error={wrongCode}
            checking={adding}
            disabled={sending}
            autoFocus
          />
        ) : null}
        <AuthErrorText message={error} />
        {notice ? (
          <AppText variant="bodySmall" color="textSecondary" style={styles.notice} accessibilityLiveRegion="polite">
            {notice}
          </AppText>
        ) : null}
        {sentTo ? (
          canResend ? (
            <OrderButton label="Send a New Code" loading={sending} disabled={adding} onPress={() => void resend()} />
          ) : (
            <AppText variant="bodySmall">
              Didn&apos;t get it? Check your spam folder. You can ask for a new code in {secondsRemaining}s.
            </AppText>
          )
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.md },
  footer: { paddingTop: spacing.sm },
  notice: { textAlign: 'center' },
});
