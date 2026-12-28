import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import type { Product } from '../../../../services/types/product';
import { normalizeCurrencyCode } from '../../../../utils/currencyFormat';
import { updateProductPriceStock } from '../api/sellerProductsApi';
import { getSellerListingErrorMessage } from '../utils/productTierErrors';
import { buyersPay, priceStockChange, priceStockRows, type PriceStockErrors } from '../utils/sellerListings';

export interface PriceStockSheetProps {
  product: Product;
  focus: 'price' | 'quantity';
  onClose: () => void;
  onSaved: () => void;
}

/** Changes a listing's price and stock without opening the full form. Mount it per product (key={id}). */
export function PriceStockSheet({ product, focus, onClose, onSaved }: PriceStockSheetProps) {
  const insets = useSafeAreaInsets();
  const [before] = useState(() => priceStockRows(product));
  const [rows, setRows] = useState(before);
  const [errors, setErrors] = useState<PriceStockErrors>({});
  const [failed, setFailed] = useState('');
  const [saving, setSaving] = useState(false);
  const withStock = before[0]?.quantity != null;
  const close = () => {
    if (!saving) onClose();
  };

  const change = (index: number, field: 'price' | 'quantity', value: string) => {
    setRows((all) => all.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    setErrors((all) => ({ ...all, [index]: { ...all[index], [field]: undefined } }));
  };

  const save = async () => {
    const result = priceStockChange(before, rows);
    if (result.errors) {
      setErrors(result.errors);
      return;
    }
    if (!result.change || !product._id) {
      onClose();
      return;
    }
    setSaving(true);
    setFailed('');
    try {
      await updateProductPriceStock(product._id, result.change);
      onSaved();
    } catch (error) {
      setFailed(getSellerListingErrorMessage(error, 'Could not save. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardWrap}
        pointerEvents="box-none"
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.header}>
            <AppText variant="h3">{withStock ? 'Price and Stock' : 'Price'}</AppText>
            <AppText variant="bodySmall" color="textSecondary" numberOfLines={1}>
              {product.productName}
            </AppText>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" style={styles.scroll}>
            {rows.map((row, index) => {
              const hint = buyersPay(product, row.price);
              const step = (by: number) =>
                change(index, 'quantity', String(Math.max(0, (Number.parseInt(row.quantity ?? '', 10) || 0) + by)));
              return (
                <View key={index} style={[styles.option, index > 0 && styles.optionBorder]}>
                  {row.options ? (
                    <AppText variant="bodyMedium" style={styles.optionName}>
                      {row.name || `Attribute ${index + 1}`}
                    </AppText>
                  ) : null}
                  <View>
                    <AppInput
                      label={`Price (${normalizeCurrencyCode(product.currency)})`}
                      value={row.price}
                      onChangeText={(text) => change(index, 'price', text)}
                      keyboardType="decimal-pad"
                      error={errors[index]?.price}
                      autoFocus={index === 0 && (focus === 'price' || !withStock)}
                      selectTextOnFocus
                    />
                    {hint && !errors[index]?.price ? <AppText variant="caption">{hint}</AppText> : null}
                  </View>
                  {row.quantity !== null ? (
                    <View style={styles.stock}>
                      <AppInput
                        label="In stock"
                        value={row.quantity}
                        onChangeText={(text) => change(index, 'quantity', text)}
                        keyboardType="number-pad"
                        placeholder="Not counted"
                        error={errors[index]?.quantity}
                        autoFocus={index === 0 && focus === 'quantity'}
                        selectTextOnFocus
                        containerStyle={styles.stockInput}
                      />
                      <StepButton icon="remove" label="One less" onPress={() => step(-1)} />
                      <StepButton icon="add" label="One more" onPress={() => step(1)} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          {failed ? (
            <AppText variant="bodySmall" color="error" style={styles.failed} accessibilityLiveRegion="polite">
              {failed}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <AppButton label="Cancel" variant="outline" onPress={close} disabled={saving} style={styles.action} />
            <AppButton label="Save Changes" onPress={() => void save()} loading={saving} style={styles.action} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'add' | 'remove'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  keyboardWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.lg,
    maxHeight: '90%',
  },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 2 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.lg },
  option: { gap: spacing.md },
  optionBorder: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.lg },
  optionName: { fontWeight: '700' },
  // The buttons sit beside the input, below its label.
  stock: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  stockInput: { flex: 1 },
  step: {
    width: 48,
    height: 48,
    marginTop: 18 + spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.fieldOutline,
  },
  pressed: { opacity: 0.7 },
  failed: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  action: { flex: 1 },
});
