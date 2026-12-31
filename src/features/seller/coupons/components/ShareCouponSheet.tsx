import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppInput } from '../../../../components/ui/AppInput';
import { AppText } from '../../../../components/ui/AppText';
import { BottomSheet } from '../../../../components/ui/BottomSheet';
import { colors, spacing } from '../../../../design-system';
import { getErrorMessage } from '../../../../services/api/errors';
import { ShareChoice } from '../../../affiliate/components/AffiliateShareSheet';
import { shopCouponUrl } from '../../../affiliate/utils/affiliateLink';
import { couponDiscountText, type ListedCoupon } from '../../../coupons/couponList';
import { copyProductLink, shareProductLink } from '../../../products/utils/shareProduct';
import { getCouponLinkPages, type CouponLinkPage } from '../api/sellerCouponsApi';

/** With fewer products than this there is nothing to search. */
const SEARCH_FROM = 6;

/** A seller's link that brings this coupon: they choose what it opens, their shop or one product, and share it. */
export function ShareCouponSheet({ coupon, onClose }: { coupon: ListedCoupon; onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [pages, setPages] = useState<{ shop: CouponLinkPage | null; products: CouponLinkPage[] } | null>(null);
  const [searchable, setSearchable] = useState(false);
  const [picked, setPicked] = useState<CouponLinkPage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(draft.trim()), 350);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    let current = true; // only the latest search may show
    setProblem(null);
    getCouponLinkPages(search).then(
      (found) => {
        if (!current) return;
        setPages(found);
        if (!search) setSearchable(found.products.length >= SEARCH_FROM);
        setPicked((page) => page ?? found.shop ?? found.products[0] ?? null);
      },
      (error) => current && setProblem(getErrorMessage(error)),
    );
    return () => {
      current = false;
    };
  }, [search, attempt]);

  const code = coupon.couponCode ?? '';
  const discount = couponDiscountText(coupon);
  const link = picked ? shopCouponUrl(picked.path, code) : '';
  const nothing = pages && !search && !pages.shop && !pages.products.length;

  return (
    <BottomSheet
      visible
      withFields
      chromeHeight={210}
      onClose={onClose}
      title={`Share ${code}`}
      contentContainerStyle={styles.content}
      footer={
        <View style={styles.actions}>
          {problem ? <AppButton label="Try Again" fullWidth onPress={() => setAttempt((n) => n + 1)} /> : null}
          <AppButton
            label="Share Link"
            fullWidth
            disabled={!link}
            onPress={() => void shareProductLink({ title: `${picked?.name} (${discount})`, url: link }).then(onClose, () => undefined)}
          />
          <AppButton
            label={copied && copied === link ? 'Link Copied' : 'Copy Link'}
            variant="outline"
            fullWidth
            disabled={!link}
            onPress={() => void copyProductLink(link).then(() => setCopied(link))}
          />
        </View>
      }
    >
      <AppText variant="bodySmall" color="textSecondary">
        {`Shoppers who open your link get ${discount} in their cart, without typing the code.`}
      </AppText>
      {problem ? (
        <AppText variant="bodySmall" color="error" accessibilityRole="alert">
          {problem}
        </AppText>
      ) : null}
      {!pages && !problem ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading your products" /> : null}
      {nothing ? (
        <AppText variant="bodySmall">You have no product in your shop yet. Once one is approved, you can share it here.</AppText>
      ) : null}
      {link ? (
        <AppText variant="bodySmall" selectable>
          {link}
        </AppText>
      ) : null}
      {pages && !nothing ? (
        <View style={styles.pages} accessibilityRole="radiogroup">
          <AppText variant="label">What should the link open?</AppText>
          {searchable ? (
            <AppInput
              accessibilityLabel="Search your products"
              placeholder="Search your products"
              value={draft}
              onChangeText={setDraft}
              autoCorrect={false}
              returnKeyType="search"
            />
          ) : null}
          {pages.shop && !search ? (
            <ShareChoice label={pages.shop.name} note="Your whole shop" chosen={picked?.path === pages.shop.path} onPress={() => setPicked(pages.shop)} />
          ) : null}
          {pages.products.map((product) => (
            <ShareChoice key={product.path} label={product.name} chosen={picked?.path === product.path} onPress={() => setPicked(product)} />
          ))}
          {search && !pages.products.length ? <AppText variant="bodySmall">No product found.</AppText> : null}
          <AppText variant="caption" color="textSecondary">
            The discount works on everything in your shop, also when the link opens one product.
          </AppText>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  pages: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
});
