import { useLayoutEffect } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../design-system';
import { resolveUserProfileImageUrl } from '../../../utils/resolveUserProfileImageUrl';
import { useAuth } from '../../auth/hooks/useAuth';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { AccountHeader, AccountSectionCard } from '../components/AccountOverview';
import { PasskeyCard } from '../components/PasskeyCard';
import { useDeleteAccount } from '../hooks/useDeleteAccount';
import { useOwnAccount } from '../hooks/useOwnAccount';
import {
  affiliateAccountSections,
  fullName,
  memberAccountSections,
  monthOf,
  type AccountSection,
} from '../utils/accountSections';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'AccountDetails'>;

const ACCOUNT_DETAILS_RETURN_TO = authReturnTo.accountDetails();

/** A buyer's Account Details; an affiliate's and an admin's My Account. Sellers have SellerShopProfileScreen. */
export function AccountDetailsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { isAuthorized } = useRequireAuth(ACCOUNT_DETAILS_RETURN_TO);
  const { user: authUser, role } = useAuth();
  const isAffiliate = role === 'affiliate';
  const userId = resolveBackendUserDocumentId(authUser);
  const deletion = useDeleteAccount(userId);
  const { user, payout, error, isRefreshing, refresh } = useOwnAccount(
    isAuthorized ? userId : undefined,
    authUser,
    isAffiliate,
  );

  // The menu's own words, as on the website.
  useLayoutEffect(() => {
    navigation.setOptions({ title: isAffiliate || role === 'admin' ? 'My Account' : 'Account Details' });
  }, [isAffiliate, navigation, role]);

  if (!isAuthorized || !user || (isAffiliate && payout === undefined)) {
    return (
      <View style={[styles.waiting, { paddingBottom: insets.bottom }]}>
        {error ? (
          <ErrorState message={error} onAction={() => void refresh()} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const sections = isAffiliate ? affiliateAccountSections(user, payout ?? null) : memberAccountSections(user);
  const next = isAffiliate ? sections.find((section) => !section.done) : undefined;
  const edit = ({ key }: AccountSection) => {
    if (key === 'payout') {
      navigation.getParent()?.navigate('PayoutAccount');
      return;
    }
    navigation.navigate('AccountEdit', { section: key === 'address' ? 'address' : 'profile' });
  };
  const since = monthOf(user.createdAt);
  const facts = isAffiliate
    ? [user.affiliateCode && `Code ${user.affiliateCode}`, since && `Since ${since}`]
    : [user.email, since && `Member since ${since}`];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl + footerInset }]}
      showsVerticalScrollIndicator={false}
      onScroll={onMarketplaceScroll}
      {...marketplaceScrollProps}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}
    >
      {error ? <ErrorState message={error} onAction={() => void refresh()} style={styles.error} /> : null}
      <AccountHeader
        image={resolveUserProfileImageUrl(user.userProfile)}
        title={fullName(user) || 'Your account'}
        subtitle={facts.filter(Boolean).join(' · ')}
        setup={isAffiliate ? { sections, doneText: "You're ready to be paid.", onNext: edit } : undefined}
      />
      {sections.map((section) => (
        <AccountSectionCard
          key={section.key}
          section={section}
          optional={!isAffiliate}
          highlight={section.key === next?.key}
          onEdit={() => edit(section)}
        />
      ))}
      <PasskeyCard />
      {/* Like the website. Affiliates and sellers have it in the menu; admins don't delete their own account. */}
      {role === 'admin' || isAffiliate ? null : (
        <>
          {deletion.error ? <ErrorState message={deletion.error} style={styles.error} /> : null}
          <Pressable
            accessibilityRole="button"
            disabled={deletion.isDeleting}
            onPress={deletion.confirmAndDelete}
            style={styles.delete}
          >
            <AppText variant="bodySmall" color="error">
              {deletion.isDeleting ? 'Deleting...' : 'Delete Account'}
            </AppText>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Not wider than reads well on a tablet.
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: spacing.lg, gap: spacing.lg },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  error: { marginHorizontal: 0 },
  delete: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg },
});
