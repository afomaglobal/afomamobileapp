import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '../../../components/ui/AppButton';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import type { CartLineItem } from '../../../services/types/cart';
import type { ServiceBookingDetails } from '../types/service';
import { useAuth } from '../../auth/hooks/useAuth';
import { sendBookingMeetingLink } from '../api/serviceBookingApi';
import { formatServiceAppointmentSummary } from '../utils/serviceTypes';

export interface ServiceAppointmentDetailsProps {
  line: CartLineItem;
  viewer?: 'buyer' | 'seller' | 'admin';
  /** Seller: the order is still on, so the meeting link can be sent. */
  canSendLink?: boolean;
  onMeetingLinkSent?: () => void;
}

/** Seller: the link customers join an online service with. One link goes to a whole training date. */
function MeetingLinkForm({ booking, onSent }: { booking: ServiceBookingDetails; onSent?: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState(booking.meetingLink ?? '');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);

  const send = async () => {
    const meetingLink = link.trim();
    if (!/^https?:\/\/\S+$/i.test(meetingLink)) {
      setError('Enter the full link, starting with https://');
      return;
    }
    if (!booking.bookingRef || !user?.accessToken) {
      setError('Could not send the link');
      return;
    }
    setSending(true);
    setError(undefined);
    try {
      const { updated = 1 } = await sendBookingMeetingLink(
        booking.bookingRef,
        meetingLink,
        user.accessToken,
      );
      setNotice(updated > 1 ? `Link sent to ${updated} bookings.` : 'Link sent.');
      setOpen(false);
      onSent?.();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send the link'));
    } finally {
      setSending(false);
    }
  };

  if (!open) {
    return (
      <>
        {notice ? <AppText variant="caption">{notice}</AppText> : null}
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setOpen(true)}>
          <AppText variant="bodySmall" color="textLink" style={styles.link}>
            {booking.meetingLink ? 'Change link' : 'Send meeting link'}
          </AppText>
        </Pressable>
      </>
    );
  }

  return (
    <View style={styles.form}>
      <AppInput
        label={booking.sessionId ? 'Goes to everyone booked on this date' : 'Goes to this customer'}
        value={link}
        onChangeText={setLink}
        placeholder="https://"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={error}
      />
      <AppButton label="Send" loading={sending} onPress={() => void send()} />
      <AppButton label="Cancel" variant="outline" disabled={sending} onPress={() => setOpen(false)} />
    </View>
  );
}

/** A booked service on an order: when, hours, places, add-ons, and the meeting link when online. */
export function ServiceAppointmentDetails({
  line,
  viewer = 'buyer',
  canSendLink = false,
  onMeetingLinkSent,
}: ServiceAppointmentDetailsProps) {
  const buyer = viewer === 'buyer';
  const summary = formatServiceAppointmentSummary(line, { buyer });
  const bd = line.bookingDetails;
  if (!bd || !summary) {
    return null;
  }
  const meetingLink = bd.meetingLink;

  return (
    <View style={styles.box}>
      <AppText variant="label">Appointment</AppText>
      <AppText variant="bodySmall" color="textSecondary">
        {summary}
      </AppText>
      {bd.addOns?.length ? (
        <AppText variant="caption" color="textMuted">
          Add-ons: {bd.addOns.map((a) => a.name).filter(Boolean).join(', ')}
        </AppText>
      ) : null}
      {bd.serviceFulfillment === 'online' ? (
        <>
          {meetingLink ? (
            <Pressable
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => void Linking.openURL(meetingLink).catch(() => undefined)}
            >
              <AppText variant="bodySmall" color="textLink" style={styles.link}>
                Join online
              </AppText>
            </Pressable>
          ) : buyer ? (
            <AppText variant="caption" color="textMuted">
              The provider will send the link. It will show here and come by email.
            </AppText>
          ) : null}
          {viewer === 'seller' && canSendLink ? (
            <MeetingLinkForm booking={bd} onSent={onMeetingLinkSent} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.medium,
    backgroundColor: colors.primarySoft,
    gap: spacing.xs,
  },
  link: {
    fontWeight: '600',
  },
  form: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
