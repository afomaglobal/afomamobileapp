import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { isAdminCouponExpired } from '../../../admin/coupons/utils/adminCouponsDisplay';
import { getAllSellerCoupons } from '../../coupons/api/sellerCouponsApi';
import type { SellerCoupon } from '../../coupons/types/sellerCoupon';
import {
  formatSellerCouponDiscount,
  formatSellerCouponExpiration,
} from '../../coupons/utils/sellerCouponDisplay';
import { sendSellerOffer, type SellerOfferItem } from '../sellerOffersApi';

export const buyersLabel = (count: number) => (count === 1 ? '1 buyer' : `${count} buyers`);

const isUsable = (coupon: SellerCoupon) =>
  Boolean(coupon._id) &&
  !isAdminCouponExpired(coupon.expirationDate) &&
  !(coupon.usageLimitPerCoupon > 0 && (coupon.usageCount ?? 0) >= coupon.usageLimitPerCoupon);

export interface SendOfferSheetProps {
  item: SellerOfferItem | null;
  sellerId: string;
  userId: string;
  onClose: () => void;
  onSent: (sent: number) => void;
  onCreateCoupon: () => void;
}

/** Pick a coupon and send it to the buyers waiting for `item`. */
export function SendOfferSheet({ item, sellerId, userId, onClose, onSent, onCreateCoupon }: SendOfferSheetProps) {
  const insets = useSafeAreaInsets();
  const [coupons, setCoupons] = useState<SellerCoupon[] | null>(null); // null while loading
  const [couponId, setCouponId] = useState<string>();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) {
      return;
    }
    let cancelled = false;
    setCoupons(null);
    setError(null);
    getAllSellerCoupons(userId)
      .then((all) => {
        if (cancelled) {
          return;
        }
        const usable = all.filter(isUsable);
        setCoupons(usable);
        setCouponId(usable[0]?._id);
      })
      .catch((caught) => {
        if (!cancelled) {
          setCoupons([]);
          setError(getErrorMessage(caught, 'Could not load your coupons.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [item, userId]);

  const close = () => {
    if (!isSending) {
      onClose();
    }
  };

  const send = async () => {
    if (!item || !couponId) {
      return;
    }
    setIsSending(true);
    setError(null);
    try {
      onSent(await sendSellerOffer(sellerId, { couponId, productId: item.product._id, source: item.source }));
    } catch (caught) {
      setError(getErrorMessage(caught, 'Could not send the offer. Please try again.'));
    } finally {
      setIsSending(false);
    }
  };

  const hasNoCoupons = coupons?.length === 0 && !error;

  return (
    <Modal visible={Boolean(item)} animationType="slide" transparent onRequestClose={close}>
      <Pressable style={styles.backdrop} accessibilityLabel="Close" onPress={close} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <AppText variant="h3">Send an offer</AppText>
        {item ? (
          <AppText variant="bodySmall" color="textSecondary">
            {buyersLabel(item.waiting)} interested in {item.product.name} will get your coupon by email and in their
            notifications.
          </AppText>
        ) : null}

        {coupons === null ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}

        {coupons?.length ? (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {coupons.map((coupon) => {
              const selected = coupon._id === couponId;
              return (
                <Pressable
                  key={coupon._id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setCouponId(coupon._id)}
                  style={[styles.coupon, selected && styles.couponSelected]}
                >
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <View style={styles.couponText}>
                    <AppText variant="label">{coupon.couponCode}</AppText>
                    <AppText variant="caption" color="textSecondary">
                      {formatSellerCouponDiscount(coupon)} off
                      {coupon.expirationDate ? ` · until ${formatSellerCouponExpiration(coupon.expirationDate)}` : ''}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {hasNoCoupons ? (
          <AppText variant="bodySmall" color="textSecondary">
            You don&apos;t have an active coupon yet. Create one, then come back here to send it.
          </AppText>
        ) : null}

        {error ? (
          <AppText variant="bodySmall" color="error">
            {error}
          </AppText>
        ) : null}

        {coupons?.length ? (
          <AppButton
            label={`Send to ${buyersLabel(item?.waiting ?? 0)}`}
            fullWidth
            loading={isSending}
            disabled={!couponId}
            onPress={() => void send()}
          />
        ) : null}
        {hasNoCoupons ? <AppButton label="Create a coupon" fullWidth onPress={onCreateCoupon} /> : null}
        <AppButton label="Cancel" variant="ghost" fullWidth disabled={isSending} onPress={close} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 27, 46, 0.45)',
  },
  sheet: {
    marginTop: 'auto',
    maxHeight: '80%',
    gap: spacing.md,
    padding: spacing.lg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  loading: {
    paddingVertical: spacing.lg,
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listContent: {
    gap: spacing.sm,
  },
  coupon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
  },
  couponSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  couponText: {
    flex: 1,
  },
});
