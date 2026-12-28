import { useCallback } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { navigateToShop } from '../../../app/navigation/shoppingNavigation';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { AccountCard, AccountHeader, AccountSectionCard } from '../../account/components/AccountOverview';
import { PasskeyCard } from '../../account/components/PasskeyCard';
import { fullName, monthOf, sellerAccountSections } from '../../account/utils/accountSections';
import { AdminSettingsHubCardSkeleton } from '../../admin/settings/components/AdminSettingsHubCardSkeleton';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { OrderButton } from '../../orders/components/OrderCards';
import { useRequireSeller } from '../hooks/useRequireSeller';
import { useSellerProfile } from '../hooks/useSellerProfile';
import type { SellerSetupSectionId } from '../types/sellerProfile';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerShopProfile'>;

const RETURN_TO = authReturnTo.sellerShopProfile();
const SKELETON_ITEMS = ['s1', 's2', 's3'] as const;

/** A seller's My Account: the same page as on the website (SellerAccountOverview there). */
export function SellerShopProfileScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isAuthorized, sellerId } = useRequireSeller(RETURN_TO);
  const { profile, isRefreshing, error, reload } = useSellerProfile(isAuthorized ? sellerId : undefined);

  // Also when coming back from the payout account, which is saved outside this profile.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  if (!isAuthorized) {
    return <View style={styles.screen} />;
  }

  if (!profile) {
    return error ? (
      <View style={[styles.waiting, { paddingBottom: insets.bottom }]}>
        <ErrorState message={error} onAction={() => void reload()} />
      </View>
    ) : (
      <View style={[styles.screen, styles.content]}>
        {SKELETON_ITEMS.map((key) => (
          <AdminSettingsHubCardSkeleton key={key} />
        ))}
      </View>
    );
  }

  const sections = sellerAccountSections(profile);
  const next = sections.find((section) => !section.done);
  const edit = (section: SellerSetupSectionId) =>
    navigation.navigate('SellerSetupSection', { section, fromAccount: true });
  const slug = profile.storeSlug?.trim() || profile.slug?.trim();
  const since = monthOf(profile.createdAt);
  const facts = [
    profile.storeTitle && fullName(profile),
    profile.uuid && `Seller #${profile.uuid}`,
    since && `Since ${since}`,
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void reload()} tintColor={colors.primary} />}
    >
      {error ? <ErrorState message={error} onAction={() => void reload()} style={styles.error} /> : null}
      <AccountHeader
        banner={profile.storeBanner?.trim() || null}
        image={profile.storeLogo?.trim() || profile.userProfile?.trim()}
        title={profile.storeTitle?.trim() || fullName(profile) || 'Your shop'}
        subtitle={facts.filter(Boolean).join(' · ')}
        link={
          slug
            ? {
                label: 'View shop',
                onPress: () => {
                  const root = navigation.getParent();
                  if (root) {
                    navigateToShop(root, slug);
                  }
                },
              }
            : undefined
        }
        setup={{
          sections,
          doneText: 'Shoppers can see everything they need.',
          onNext: () => next && edit(next.opens),
        }}
      />
      {sections.map((section) => (
        <AccountSectionCard
          key={section.key}
          section={section}
          highlight={section.key === next?.key}
          onEdit={() => edit(section.opens)}
        />
      ))}
      <AccountCard
        icon="car-outline"
        title="Shipping and currency"
        blurb="Delivery options and the currency you sell in"
      >
        <AppText variant="bodySmall" color="textSecondary">
          Set how you ship and how prices show to shoppers.
        </AppText>
        <OrderButton label="Open Settings" onPress={() => navigation.navigate('SellerShippingConfig')} />
      </AccountCard>
      <PasskeyCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Not wider than reads well on a tablet.
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: spacing.lg, gap: spacing.lg },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  error: { marginHorizontal: 0 },
});
