import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { AuthErrorText, OtpInput } from '../../auth/components/AuthForm';
import { useOtpResendCooldown } from '../../auth/hooks/useOtpResendCooldown';
import { isCompleteOtp } from '../../auth/utils/otp';
import { OrderButton } from '../../orders/components/OrderCards';
import { sendEmailCodes } from '../api/emailChangeApi';
import { refusedMailbox, type EmailChange, type Mailbox, type SentEmailCodes } from '../utils/emailChange';

interface EmailCodesSheetProps {
  /** The new address. */
  email: string;
  /** Saves the profile with the codes. Throws when it is refused. */
  onSave: (emailChange: EmailChange) => Promise<void>;
  onClose: () => void;
}

/** Changing the account's email: first the code from the old mailbox, then the one from the new. */
export function EmailCodesSheet({ email, onSave, onClose }: EmailCodesSheetProps) {
  const [sent, setSent] = useState<SentEmailCodes | null>(null);
  const [step, setStep] = useState<Mailbox>('current');
  const [codes, setCodes] = useState({ current: '', new: '' });
  const [sending, setSending] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wrongCode, setWrongCode] = useState(false);
  const { secondsRemaining, canResend, restartCooldown } = useOtpResendCooldown(Boolean(sent));
  const open = useRef(true);

  const send = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      const answer = await sendEmailCodes(email);
      if (open.current) {
        setSent(answer);
        setStep('current');
        setCodes({ current: '', new: '' });
        setWrongCode(false);
      }
    } catch (problem) {
      if (open.current) {
        setError(getErrorMessage(problem));
      }
    } finally {
      if (open.current) {
        setSending(false);
      }
    }
  }, [email]);
  useEffect(() => {
    open.current = true;
    void send();
    return () => {
      open.current = false;
    };
  }, [send]);

  const next = async (code: string) => {
    if (!sent || sending || saving || !isCompleteOtp(code)) {
      return;
    }
    setError(null);
    setWrongCode(false);
    if (step === 'current') {
      setStep('new');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        currentToken: sent.currentToken,
        currentCode: codes.current,
        newToken: sent.newToken,
        newCode: code,
      });
    } catch (problem) {
      if (!open.current) {
        return;
      }
      setError(getErrorMessage(problem));
      const mailbox = refusedMailbox(problem);
      if (mailbox) {
        setStep(mailbox);
        setCodes((now) => ({ ...now, [mailbox]: '' }));
        setWrongCode(true);
      }
      setSaving(false);
    }
  };
  const resend = () => {
    restartCooldown();
    void send();
  };
  const close = () => {
    if (!saving) {
      onClose();
    }
  };
  const code = codes[step];

  return (
    <BottomSheet
      visible
      onClose={close}
      title="Confirm Your New Email"
      withFields
      dismissOnBackdropPress={false}
      footer={
        <View style={styles.footer}>
          {sent ? (
            <OrderButton
              label={step === 'current' ? 'Continue' : 'Change Email'}
              kind="main"
              loading={saving}
              disabled={sending || !isCompleteOtp(code)}
              onPress={() => void next(code)}
            />
          ) : (
            <OrderButton label="Try Again" kind="main" loading={sending} onPress={() => void send()} />
          )}
          <OrderButton label="Cancel" disabled={saving} onPress={close} />
        </View>
      }
    >
      <View style={styles.body}>
        <AppText variant="bodyMedium">
          {sent
            ? step === 'current'
              ? `Step 1 of 2: enter the code we sent to your old address, ${sent.currentEmail}.`
              : `Step 2 of 2: enter the code we sent to your new address, ${sent.email}.`
            : 'You sign in with your email. To keep your account safe, we send a code to your old address and one to the new.'}
        </AppText>
        {sent ? (
          <OtpInput
            key={step}
            value={code}
            onChange={(value) => {
              setCodes((now) => ({ ...now, [step]: value }));
              if (value) {
                setError(null);
                setWrongCode(false);
              }
            }}
            onComplete={(value) => void next(value)}
            error={wrongCode}
            checking={saving}
            disabled={sending}
            autoFocus
          />
        ) : null}
        <AuthErrorText message={error} />
        {sent ? (
          <>
            {canResend ? (
              <OrderButton label="Send New Codes" loading={sending} disabled={saving} onPress={resend} />
            ) : (
              <AppText variant="bodySmall">
                Didn&apos;t get it? Check your spam folder. You can ask for new codes in {secondsRemaining}s.
              </AppText>
            )}
            {step === 'current' ? (
              <AppText variant="bodySmall">Can&apos;t open your old email any more? Write to support@afoma.io.</AppText>
            ) : null}
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.md },
  footer: { gap: spacing.sm, paddingTop: spacing.sm },
});
