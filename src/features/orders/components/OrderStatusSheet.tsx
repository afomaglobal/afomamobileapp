import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { colors, layout, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import type { CartLineItem } from '../../../services/types/cart';
import { saveItemStatus, saveOrderStatus } from '../api/orderStatusApi';
import { askText, statusChoices } from '../utils/orderManage';
import type { PageOrder } from '../utils/orderProgress';
import { ButtonRow, OrderButton } from './OrderCards';

/** The items it is about, and the status that is chosen already. */
export interface StatusChange {
  lines: CartLineItem[];
  value?: string;
}

interface OrderStatusSheetProps {
  change: StatusChange | null;
  order: PageOrder;
  admin: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** Change the status of an order or some of its items. Cancelled and Returned ask first. */
export function OrderStatusSheet({ change, order, admin, onClose, onChanged }: OrderStatusSheetProps) {
  const [value, setValue] = useState('');
  const [left, setLeft] = useState<string[]>([]); // products taken off the list
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (change) {
      setValue(change.value ?? '');
      setLeft([]);
      setAsking(false);
      setError('');
    }
  }, [change]);

  const choices = change ? statusChoices(order, change.lines, admin) : [];
  const choice = choices.find((c) => c.value === value);
  const products = (choice?.products ?? []).filter(({ id }) => choice?.whole || !left.includes(id));
  const ready = Boolean(choice && (choice.whole || products.length));
  const ask = asking && choice ? askText(choice, products.length, admin) : null;

  const save = async () => {
    if (!choice || !order._id) return;
    if (choice.ask && !asking) {
      setAsking(true);
      return;
    }
    setSaving(true);
    setError('');
    let done = 0;
    try {
      if (choice.whole) {
        await saveOrderStatus(order._id, choice.value);
      } else {
        for (const { id } of products) {
          // One email for all of them, with the last.
          await saveItemStatus(order._id, id, choice.value, done === products.length - 1);
          done += 1;
        }
      }
      onClose();
      onChanged();
    } catch (problem) {
      setAsking(false);
      setError(
        done
          ? `Only ${done} of ${products.length} items were changed. Please try again.`
          : getErrorMessage(problem, "We couldn't change the status. Please try again."),
      );
      if (done) onChanged();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={Boolean(change)}
      onClose={() => !saving && onClose()}
      title={ask ? ask.title : 'Update Status'}
      backgroundColor={colors.background}
      chromeHeight={140}
      contentContainerStyle={styles.body}
      footer={
        <ButtonRow>
          <OrderButton label={ask ? 'Go Back' : 'Close'} disabled={saving} onPress={() => (ask ? setAsking(false) : onClose())} />
          <OrderButton
            label={ask ? ask.yes : 'Save Status'}
            kind={ask ? 'dangerMain' : 'main'}
            loading={saving}
            disabled={!ready}
            onPress={() => void save()}
          />
        </ButtonRow>
      }
    >
      {ask ? (
        <>
          <AppText variant="body">{ask.text}</AppText>
          {products.map(({ id, name }) => (
            <AppText key={id} variant="bodyMedium">
              • {name}
            </AppText>
          ))}
        </>
      ) : (
        <>
          <AppText variant="label">New status</AppText>
          <View style={styles.choices} accessibilityRole="radiogroup">
            {choices.map((c) => {
              const chosen = c.value === value;
              return (
                <Pressable
                  key={c.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  accessibilityLabel={`${c.label}. ${c.hint}`}
                  onPress={() => setValue(c.value)}
                  style={({ pressed }) => [styles.choice, chosen && styles.chosen, pressed && styles.pressed]}
                >
                  <Ionicons name={chosen ? 'radio-button-on' : 'radio-button-off'} size={20} color={colors.primary} />
                  <View style={styles.grow}>
                    <AppText variant="bodyMedium" style={styles.strong}>
                      {c.label}
                    </AppText>
                    <AppText variant="caption">{c.hint}</AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {choice && !choice.whole && choice.products.length > 1 ? (
            <>
              <AppText variant="label">For which items?</AppText>
              <View style={styles.items}>
                {choice.products.map(({ id, name }, i) => {
                  const on = !left.includes(id);
                  return (
                    <Pressable
                      key={id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={name}
                      onPress={() => setLeft((now) => (on ? [...now, id] : now.filter((x) => x !== id)))}
                      style={({ pressed }) => [styles.itemRow, i > 0 && styles.itemLine, pressed && styles.pressed]}
                    >
                      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
                      <AppText variant="bodySmall" color="textPrimary" style={styles.grow}>
                        {name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
          {error ? (
            <AppText variant="bodySmall" color="error" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chosen: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pressed: { opacity: 0.7 },
  grow: { flex: 1, minWidth: 0 },
  strong: { fontWeight: '600' },
  items: { paddingHorizontal: spacing.md, borderRadius: radius.large, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchTarget, paddingVertical: spacing.sm },
  itemLine: { borderTopWidth: 1, borderTopColor: colors.border },
});
