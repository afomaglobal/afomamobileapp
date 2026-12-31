import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { colors, layout, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { couponDiscountText } from '../../coupons/couponList';
import { copyProductLink, shareProductLink } from '../../products/utils/shareProduct';
import { getShopLinkCoupons } from '../../seller/coupons/api/sellerCouponsApi';
import { fetchShortLink, withCoupon, type ShortLink } from '../api/affiliateApi';
import { offerText, shopCouponUrl } from '../utils/affiliateLink';
import { onAffiliateShare, type AffiliateShare } from '../utils/affiliateShare';

/** One of several to choose from. */
export function ShareChoice({ label, note, chosen, onPress }: { label: string; note?: string; chosen: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={[styles.discount, chosen && styles.discountChosen]}
    >
      <Ionicons name={chosen ? 'radio-button-on' : 'radio-button-off'} size={20} color={chosen ? colors.primary : colors.textMuted} />
      <View style={styles.discountText}>
        <AppText variant="label">{label}</AppText>
        {note ? (
          <AppText variant="caption" color="textSecondary">
            {note}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * A signed-in affiliate shares a product or shop: their short link, with one of their discounts if they like.
 * A seller shares the page itself, and can add a coupon when it is their own.
 */
export function AffiliateShareSheet() {
  const [share, setShare] = useState<AffiliateShare | null>(null);
  /** undefined: being made; null: this page or person has no short link, so the address is shared. */
  const [short, setShort] = useState<ShortLink | null | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const [coupon, setCoupon] = useState('');
  const [copied, setCopied] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => onAffiliateShare(setShare), []);
  const close = useCallback(() => setShare(null), []);

  useEffect(() => {
    if (!share) return undefined;
    let current = true;
    setShort(undefined);
    setProblem(null);
    setCoupon('');
    setCopied('');
    // Without their coupons a seller can still share the page.
    const making: Promise<ShortLink | null> = share.isSeller
      ? getShopLinkCoupons(share.url).then((coupons) => ({ link: share.url, clicks: 0, coupons }), () => null)
      : fetchShortLink(share.url);
    making.then(
      (made) => current && setShort(made),
      // Never the plain address when the link failed: they would earn nothing and not know.
      (error) => current && setProblem(getErrorMessage(error)),
    );
    return () => {
      current = false;
    };
  }, [share, attempt]);

  if (!share) return null;
  const coupons = short?.coupons ?? [];
  const offer = coupons.find((c) => c.code === coupon);
  const link = share.isSeller && offer ? shopCouponUrl(share.url, coupon) : short ? withCoupon(short.link, coupon) : share.url;
  const title = offer ? `${share.title} (${couponDiscountText(offer)})` : share.title;

  return (
    <BottomSheet
      visible
      onClose={close}
      title={share.heading}
      contentContainerStyle={styles.content}
      footer={
        <View style={styles.actions}>
          {problem ? (
            <AppButton label="Try Again" fullWidth onPress={() => setAttempt((n) => n + 1)} />
          ) : (
            <>
              <AppButton
                label="Share Link"
                fullWidth
                disabled={short === undefined}
                onPress={() => void shareProductLink({ title, url: link }).then(close, () => undefined)}
              />
              <AppButton
                label={copied === link ? 'Link Copied' : 'Copy Link'}
                variant="outline"
                fullWidth
                disabled={short === undefined}
                onPress={() => void copyProductLink(link).then(() => setCopied(link))}
              />
            </>
          )}
        </View>
      }
    >
      <AppText variant="bodyMedium">{share.title}</AppText>
      {problem ? (
        <AppText variant="bodySmall" color="error" accessibilityRole="alert">
          {problem}
        </AppText>
      ) : null}
      {short === undefined && !problem ? <ActivityIndicator color={colors.primary} accessibilityLabel="Making your link" /> : null}
      {coupons.length ? (
        <View style={styles.discounts} accessibilityRole="radiogroup">
          <AppText variant="bodySmall" color="textSecondary">
            Add a discount? Shoppers get it without typing a code.
          </AppText>
          <ShareChoice label="No discount" chosen={!offer} onPress={() => setCoupon('')} />
          {coupons.map((c) => (
            <ShareChoice key={c.code} label={c.code} note={offerText(c)} chosen={c.code === coupon} onPress={() => setCoupon(c.code)} />
          ))}
        </View>
      ) : null}
      {short ? (
        <AppText variant="bodySmall" selectable>
          {link}
        </AppText>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  discounts: {
    gap: spacing.sm,
  },
  discount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
  },
  discountChosen: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  discountText: {
    flex: 1,
  },
  actions: {
    gap: spacing.sm,
  },
});
