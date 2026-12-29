import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { confirmDelivery, reportDeliveryProblem } from '../../../services/api/ordersApi';
import type { DeliveryProblemReason } from '../../../services/types/order';
import {
  DELIVERY_PROBLEM_REASONS,
  canReportProblem,
  getBuyerDeliveryText,
  getDeliveryItems,
  getShopDeliveryText,
} from '../utils/deliveryCheck';
import { InfoCard, OrderButton } from './OrderCards';

type Order = Parameters<typeof getDeliveryItems>[0];

interface DeliveryCheckSectionProps {
  order: Order;
  orderId: string;
  onChanged: () => void;
}

/** The buyer says if the shipped items arrived. */
export function DeliveryCheckSection({ order, orderId, onChanged }: DeliveryCheckSectionProps) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [reporting, setReporting] = useState<string[]>([]); // the items a problem is reported for
  const isReporting = reporting.length > 0;
  const [isSaving, setIsSaving] = useState(false);
  const items = getDeliveryItems(order);
  if (!items.length) {
    return null;
  }

  const waiting = items.filter((item) => item.state === 'waiting');
  const chosen = waiting.map((item) => item.productId).filter((id) => !skipped.includes(id));
  const toggle = (id: string) =>
    setSkipped((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));

  const save = async (work: () => Promise<void>) => {
    setIsSaving(true);
    try {
      await work();
      setReporting([]);
      onChanged();
    } catch (error) {
      Alert.alert('Not Saved', getErrorMessage(error, "We couldn't save your answer. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };
  const received = (productIds: string[]) => void save(() => confirmDelivery(orderId, productIds));

  return (
    <InfoCard title={waiting.length ? 'Did Your Order Arrive?' : 'Delivery'} icon="checkmark-done-outline">
      {waiting.length > 1 ? (
        <AppText variant="bodySmall" color="textSecondary">
          Choose the items your answer is about.
        </AppText>
      ) : null}

      {items.map((item) => {
        const canChoose = item.state === 'waiting' && waiting.length > 1;
        const isChosen = chosen.includes(item.productId);
        return (
          <View key={item.productId} style={styles.item}>
            <Pressable
              style={styles.row}
              disabled={!canChoose}
              onPress={() => toggle(item.productId)}
              accessibilityRole={canChoose ? 'checkbox' : undefined}
              accessibilityState={canChoose ? { checked: isChosen } : undefined}
            >
              {canChoose ? (
                <Ionicons name={isChosen ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
              ) : null}
              {item.image ? <Image source={{ uri: item.image }} style={styles.image} /> : null}
              <View style={styles.text}>
                <AppText variant="bodyMedium">{item.name}</AppText>
                <AppText variant="bodySmall" color="textSecondary">
                  {getBuyerDeliveryText(item)}
                </AppText>
              </View>
            </Pressable>
            {item.state !== 'waiting' && canReportProblem(item) ? (
              <OrderButton
                label="Report a Problem"
                disabled={isSaving}
                onPress={() => setReporting([item.productId])}
              />
            ) : null}
            {item.state === 'problem' ? (
              <OrderButton
                label="It's Solved, I Received It"
                disabled={isSaving}
                onPress={() => received([item.productId])}
              />
            ) : null}
          </View>
        );
      })}

      {waiting.length ? (
        <>
          <OrderButton
            kind="main"
            label="I Received It"
            loading={isSaving && !isReporting}
            disabled={isSaving || !chosen.length}
            onPress={() => received(chosen)}
          />
          <OrderButton
            label="Report a Problem"
            disabled={isSaving || !chosen.length}
            onPress={() => setReporting(chosen)}
          />
        </>
      ) : null}

      <AppText variant="bodySmall" color="textSecondary">
        Need help? Write to support@afoma.io
      </AppText>

      <ProblemSheet
        visible={isReporting}
        isSaving={isSaving}
        products={items.filter((item) => reporting.includes(item.productId)).map((item) => item.name).join(', ')}
        onClose={() => setReporting([])}
        onSend={(reason, message) =>
          void save(() => reportDeliveryProblem(orderId, { productIds: reporting, reason, message }))
        }
      />
    </InfoCard>
  );
}

interface ProblemSheetProps {
  visible: boolean;
  isSaving: boolean;
  products: string;
  onClose: () => void;
  onSend: (reason: DeliveryProblemReason, message: string) => void;
}

function ProblemSheet({ visible, isSaving, products, onClose, onSend }: ProblemSheetProps) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<DeliveryProblemReason>();
  const [message, setMessage] = useState('');
  const [tried, setTried] = useState(false); // Send Report was pressed: say what is missing
  const missing = !reason
    ? 'Choose what went wrong.'
    : reason === 'other' && !message.trim()
      ? 'Tell us what went wrong in the message.'
      : '';
  const send = () => {
    setTried(true);
    if (reason && !missing) onSend(reason, message);
  };
  const close = () => {
    setTried(false);
    if (!isSaving) onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
        <ScrollView
          style={styles.sheet}
          contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + spacing.lg }]}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <AppText variant="h3">Report a Problem</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            {products}
          </AppText>
          {DELIVERY_PROBLEM_REASONS.map(({ value, label }) => (
            <Pressable
              key={value}
              style={styles.reason}
              onPress={() => setReason(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: reason === value }}
            >
              <Ionicons name={reason === value ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} />
              <AppText variant="bodyMedium" style={styles.text}>
                {label}
              </AppText>
            </Pressable>
          ))}
          <AppInput
            label={reason === 'other' ? 'Message' : 'Message (optional)'}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={1000}
            style={styles.message}
          />
          {tried && missing ? (
            <AppText variant="bodySmall" color="error" accessibilityLiveRegion="polite">
              {missing}
            </AppText>
          ) : null}
          <OrderButton
            kind="main"
            label="Send Report"
            loading={isSaving}
            disabled={isSaving}
            onPress={send}
          />
          <OrderButton label="Cancel" disabled={isSaving} onPress={close} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface DeliveryStateSectionProps {
  order: Order;
  orderId: string;
  /** Admins only: a problem can be settled. */
  onSettled?: () => void;
}

/** For the seller and the admin: where the buyer's confirmation stands. */
export function DeliveryStateSection({ order, orderId, onSettled }: DeliveryStateSectionProps) {
  const [isSaving, setIsSaving] = useState(false);
  const items = getDeliveryItems(order);
  if (!items.length) {
    return null;
  }

  const settle = async (productId: string) => {
    setIsSaving(true);
    try {
      await confirmDelivery(orderId, [productId]);
      onSettled?.();
    } catch (error) {
      Alert.alert('Not Saved', getErrorMessage(error, "We couldn't save it. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };
  const askToSettle = (productId: string, name: string) =>
    Alert.alert('Mark as Delivered', `This settles the problem with ${name}, and the seller can be paid for it.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark as Delivered', onPress: () => void settle(productId) },
    ]);

  return (
    <InfoCard title="Buyer Confirmation" icon="checkmark-done-outline">
      {items.map((item) => (
        <View key={item.productId} style={styles.item}>
          <AppText variant="bodyMedium">{item.name}</AppText>
          <AppText variant="bodySmall" color={item.state === 'problem' ? 'error' : 'textSecondary'}>
            {getShopDeliveryText(item)}
          </AppText>
          {item.state === 'problem' ? (
            <AppText variant="bodySmall" color="textSecondary">
              {onSettled
                ? "The seller isn't paid for it until you mark it as delivered. To refund the buyer instead, set the item to Returned."
                : 'AFOMA is looking into it. You are paid once it is solved.'}
            </AppText>
          ) : null}
          {onSettled && item.state === 'problem' ? (
            <OrderButton
              kind="main"
              label="Mark as Delivered"
              disabled={isSaving}
              loading={isSaving}
              onPress={() => askToSettle(item.productId, item.name)}
            />
          ) : null}
        </View>
      ))}
    </InfoCard>
  );
}

const styles = StyleSheet.create({
  item: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  image: {
    width: 52,
    height: 52,
    borderRadius: radius.medium,
  },
  text: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    flexGrow: 0,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
  },
  sheetContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  message: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
});
