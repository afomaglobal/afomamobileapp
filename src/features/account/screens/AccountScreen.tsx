import { useCallback } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { IS_CREATOR_WALLET_AVAILABLE } from '../../seller/membership/utils/creatorWalletAvailability';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToSellerScreen } from '../../../app/navigation/sellerNavigation';
import { navigateToHomeTab } from '../../../app/navigation/shoppingNavigation';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import type { SellerNavigation, SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { navigateToAdminScreen } from '../../../features/admin/navigation/adminNavigation';
import type { AdminNavigation, AdminStackParamList } from '../../../features/admin/navigation/adminTypes';
import {
  openAdminAddProductFlow,
  openAdminAddServiceFlow,
} from '../../admin/product-management/utils/adminListingHubNavigation';
import {
  openSellerAddProductFlow,
  openSellerAddServiceFlow,
} from '../../seller/products/utils/sellerProductCreationNavigation';
import { colors, radius, spacing } from '../../../design-system';
import { ImageUploadSourceSheet } from '../../../components/ui/ImageUploadSourceSheet';
import { useAuth } from '../../auth/hooks/useAuth';
import { openAuthLogin } from '../../auth/utils/authNavigation';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { logOutToHome } from '../../auth/utils/logOut';
import { resolveAuthSellerId } from '../../auth/utils/resolveAuthSellerId';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { resolveBackendUserDocumentId } from '../../auth/utils/resolveBackendUserDocumentId';
import { useSellerProfile } from '../../seller/hooks/useSellerProfile';
import { useAccountMemberSince } from '../hooks/useAccountMemberSince';
import { useAccountProfilePhoto } from '../hooks/useAccountProfilePhoto';
import { useDeleteAccount } from '../hooks/useDeleteAccount';
import { AccountMenuSection } from '../components/AccountMenuSection';
import { AccountProfileHeader } from '../components/AccountProfileHeader';
import { AccountSellerSetupCard } from '../components/AccountSellerSetupCard';
import { accountMenu, GUEST_MENU, type AccountMenuGroup, type AccountMenuTarget } from '../utils/accountMenus';
import type { MainTabParamList, RootStackParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

type Props = BottomTabScreenProps<MainTabParamList, 'AccountTab'>;

const SUPPORT_EMAIL = 'support@afoma.io';

/** Opens Mail; when no mail app or account is set up, shows the address with a Copy button instead. */
async function openSupportEmail(): Promise<void> {
  const showAddress = () => {
    Alert.alert('Help & Support', `Email us at ${SUPPORT_EMAIL} and we'll get back to you.`, [
      {
        text: 'Copy email',
        onPress: () => {
          void Clipboard.setStringAsync(SUPPORT_EMAIL);
        },
      },
      { text: 'OK', style: 'cancel' },
    ]);
  };

  // No canOpenURL check: on iOS it needs the scheme declared and can wrongly say no. Opening
  // fails when there's no mail app or account, and then the address is shown instead.
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}`);
  } catch {
    showAddress();
  }
}

const ACCOUNT_RETURN_TO = authReturnTo.accountTab();

export function AccountScreen(_props: Props) {
  const insets = useSafeAreaInsets();
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const shoppingNavigation = useNavigation<NativeStackNavigationProp<ShoppingStackParamList>>();
  const { user, role, fullAccess, logout, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  // No forced login here: guests get their own Account view with sign-in (see below).

  const authUserId = resolveAuthUserId(user);
  const memberSince = useAccountMemberSince(isAuthenticated ? authUserId : undefined);
  const { isUploading: isPhotoUploading, openPhotoActions, imageUploadSheetProps } = useAccountProfilePhoto(
    isAuthenticated ? authUserId : undefined,
  );

  const sellerId = resolveAuthSellerId(user);
  const isSeller = role === 'seller' && Boolean(sellerId);
  const isAdmin = role === 'admin';
  const { profile, isLoading: isProfileLoading, reload: reloadSellerProfile } = useSellerProfile(
    isSeller ? sellerId : undefined,
  );
  const deletion = useDeleteAccount(resolveBackendUserDocumentId(user));
  const showSellerSetupCard = isSeller && Boolean(profile) && !isProfileLoading;

  useFocusEffect(
    useCallback(() => {
      if (isSeller && sellerId) {
        void reloadSellerProfile();
      }
    }, [isSeller, reloadSellerProfile, sellerId]),
  );

  const goSeller = <S extends keyof SellerStackParamList>(
    screen: S,
    params?: SellerStackParamList[S],
  ) => {
    navigateToSellerScreen(rootNavigation, screen, params);
  };

  const handleContinueSellerSetup = () => {
    goSeller('SellerSetup');
  };

  // The add flows only navigate; from this tab that is into the seller or admin screens.
  const sellerScreens = { navigate: goSeller } as unknown as SellerNavigation;
  const adminScreens = {
    navigate: <S extends keyof AdminStackParamList>(screen: S, params?: AdminStackParamList[S]) =>
      navigateToAdminScreen(rootNavigation, screen, params),
  } as unknown as AdminNavigation;

  const openMenuTarget = (target: AccountMenuTarget) => {
    if ('stack' in target) {
      if (target.stack === 'Shopping') {
        shoppingNavigation.navigate(target.screen as 'Orders', target.params as undefined);
      } else if (target.stack === 'Seller') {
        goSeller(target.screen, target.params);
      } else {
        navigateToAdminScreen(rootNavigation, target.screen, target.params);
      }
      return;
    }
    switch (target.action) {
      case 'addProduct':
      case 'addService': {
        const isProduct = target.action === 'addProduct';
        if (isAdmin) {
          (isProduct ? openAdminAddProductFlow : openAdminAddServiceFlow)(adminScreens);
        } else if (!profile) {
          // Not loaded yet, so it isn't known whether they may add: the page with the same buttons finds out.
          goSeller('SellerListingManagement');
        } else if (isProduct) {
          openSellerAddProductFlow(sellerScreens, profile);
        } else {
          void openSellerAddServiceFlow(sellerScreens, profile, sellerId);
        }
        return;
      }
      case 'support':
        void openSupportEmail();
        return;
      case 'logout':
        void logOutToHome({ firstName: user?.firstName, logout, goHome: () => navigateToHomeTab(rootNavigation) });
        return;
      case 'deleteAccount':
        deletion.confirmAndDelete();
    }
  };

  const renderMenu = (menu: AccountMenuGroup[]) =>
    menu.map((group) => (
      <AccountMenuSection key={group.title ?? group.items[0].label} {...group} onOpen={openMenuTarget} />
    ));

  if (!isAuthLoading && !isAuthenticated) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl + footerInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.guestCard}>
          <AppText variant="h3">Welcome to AFOMA</AppText>
          <AppText variant="bodySmall" color="textSecondary">
            Sign in to see your orders, save favourites and message sellers. You can browse and
            check out as a guest without an account.
          </AppText>
          <AppButton
            label="Sign in"
            fullWidth
            onPress={() => openAuthLogin(rootNavigation, ACCOUNT_RETURN_TO)}
          />
          <AppButton
            label="Create account"
            variant="outline"
            fullWidth
            onPress={() => rootNavigation.navigate('Auth', { screen: 'RegisterChoice' })}
          />
        </View>
        {renderMenu(GUEST_MENU)}
      </ScrollView>
    );
  }

  return (
    <>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl + footerInset },
      ]}
      showsVerticalScrollIndicator={false}
      onScroll={onMarketplaceScroll}
      {...marketplaceScrollProps}
    >
      <AccountProfileHeader
        user={user}
        isAuthenticated={isAuthenticated}
        memberSince={memberSince}
        isPhotoUploading={isPhotoUploading}
        onAvatarPress={openPhotoActions}
      />

      {showSellerSetupCard ? (
        <AccountSellerSetupCard
          profile={profile}
          profileSetup={profile?.profileSetup}
          onContinueSetup={handleContinueSellerSetup}
        />
      ) : null}

      {renderMenu(accountMenu({ role, fullAccess, sellerId, hasWallet: IS_CREATOR_WALLET_AVAILABLE }))}

      {deletion.isDeleting ? (
        <AppText variant="bodySmall" color="textSecondary">
          Deleting your account...
        </AppText>
      ) : null}
      {deletion.error ? (
        <AppText variant="bodySmall" color="error" accessibilityRole="alert">
          {deletion.error}
        </AppText>
      ) : null}
    </ScrollView>

    <ImageUploadSourceSheet {...imageUploadSheetProps} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  guestCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.large,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
});
