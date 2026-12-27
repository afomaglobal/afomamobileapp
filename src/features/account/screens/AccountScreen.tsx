import { useCallback, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { IS_CREATOR_WALLET_AVAILABLE } from '../../seller/membership/utils/creatorWalletAvailability';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { navigateToSellerScreen } from '../../../app/navigation/sellerNavigation';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import type { SellerStackParamList } from '../../../app/navigation/sellerTypes';
import { navigateToAdminScreen } from '../../../features/admin/navigation/adminNavigation';
import { ADMIN_ACCOUNT_MENU_ITEMS } from '../../../features/admin/navigation/adminAccountMenuItems';
import { colors, radius, spacing } from '../../../design-system';
import { ImageUploadSourceSheet } from '../../../components/ui/ImageUploadSourceSheet';
import { GOODBYE_MS } from '../../../constants/auth';
import { Goodbye } from '../../auth/components/SignInMotion';
import { useAuth } from '../../auth/hooks/useAuth';
import { openAuthLogin } from '../../auth/utils/authNavigation';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { resolveAuthSellerId } from '../../auth/utils/resolveAuthSellerId';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { useSellerProfile } from '../../seller/hooks/useSellerProfile';
import { useAccountMemberSince } from '../hooks/useAccountMemberSince';
import { useAccountProfilePhoto } from '../hooks/useAccountProfilePhoto';
import { AccountMenuRow } from '../components/AccountMenuRow';
import { AccountMenuSectionLabel } from '../components/AccountMenuSectionLabel';
import type { AccountMenuIconName } from '../components/AccountMenuIcon';
import { AccountProfileHeader } from '../components/AccountProfileHeader';
import { AccountMembershipBanner } from '../components/AccountMembershipBanner';
import { AccountSellerSetupCard } from '../components/AccountSellerSetupCard';
import { useSellerMembership } from '../../seller/membership/hooks/useSellerMembership';
import { formatCommissionPercent, formatSellerPlanStatusLabel } from '../../seller/membership/utils/membershipDisplay';
import type { MainTabParamList, RootStackParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import { getStorefrontBaseUrl } from '../../../utils/storefrontUrl';

type Props = BottomTabScreenProps<MainTabParamList, 'AccountTab'>;

type AccountNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<ShoppingStackParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

type AccountMenuItem = {
  key: string;
  icon: AccountMenuIconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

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

/** Logging out says goodbye over the whole app; behind it the account page turns into the guest one. */
export function AccountScreen(props: Props) {
  const { user, logout } = useAuth();
  const still = useReducedMotion();
  /** The first name of who is logging out. */
  const [leaving, setLeaving] = useState<string | null>(null);
  const logoutInFlightRef = useRef(false);
  const handleLogout = async () => {
    if (logoutInFlightRef.current) {
      return;
    }
    logoutInFlightRef.current = true;
    setLeaving(user?.firstName?.trim() ?? '');
    try {
      await Promise.all([logout(), new Promise((resolve) => setTimeout(resolve, still ? 0 : GOODBYE_MS))]);
    } finally {
      logoutInFlightRef.current = false;
      setLeaving(null);
    }
  };

  return (
    <>
      <AccountContent {...props} onLogout={() => void handleLogout()} />
      <Goodbye firstName={leaving} />
    </>
  );
}

function AccountContent({ onLogout }: Props & { onLogout: () => void }) {
  const insets = useSafeAreaInsets();
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const stackNavigation = useNavigation<AccountNavigationProp>();
  const { user, role, fullAccess, isAuthenticated, isLoading: isAuthLoading } = useAuth();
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
  const { membership } = useSellerMembership(isSeller ? sellerId : undefined);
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

  const personalItems: AccountMenuItem[] = [
    {
      key: 'account-details',
      icon: 'account-details',
      label: 'Account Details',
      onPress: () => stackNavigation.navigate('AccountDetails'),
    },
  ];

  if (isSeller) {
    personalItems.push({
      key: 'shop-profile',
      icon: 'shop-profile',
      label: 'Shop Profile',
      onPress: () => goSeller('SellerShopProfile'),
    });
  }

  personalItems.push(
    {
      key: 'orders',
      icon: 'orders',
      label: 'My Orders',
      onPress: () => stackNavigation.navigate('Orders'),
    },
    {
      key: 'wishlist',
      icon: 'wishlist',
      label: 'Wishlist',
      onPress: () => stackNavigation.navigate('Wishlist'),
    },
    {
      key: 'messages',
      icon: 'messages',
      label: 'Messages',
      onPress: () => stackNavigation.navigate('ChatList'),
    },
    {
      key: 'following',
      icon: 'following',
      label: 'Following',
      onPress: () => stackNavigation.navigate('Following'),
    },
    {
      key: 'addresses',
      icon: 'addresses',
      label: 'Addresses',
      onPress: () => stackNavigation.navigate('AddressBook'),
    },
    ...(role === 'affiliate'
      ? [
          {
            key: 'affiliate-dashboard',
            icon: 'dashboard',
            label: 'Dashboard',
            onPress: () => stackNavigation.navigate('AffiliateDashboard'),
          } as AccountMenuItem,
          {
            key: 'affiliate-links',
            icon: 'affiliate-links',
            label: 'My Links',
            onPress: () => stackNavigation.navigate('AffiliateLinks'),
          } as AccountMenuItem,
          {
            key: 'affiliate-sellers',
            icon: 'affiliate-sellers',
            label: 'My Sellers',
            onPress: () => stackNavigation.navigate('AffiliateSellers'),
          } as AccountMenuItem,
        ]
      : []),
    {
      key: 'referral-earnings',
      icon: 'referral-earnings',
      label: role === 'affiliate' ? 'Earnings' : isSeller ? 'Referral Earning' : 'Referral Earnings',
      onPress: () => stackNavigation.navigate('ReferralEarnings'),
    },
  );

  const sellerItems: AccountMenuItem[] = isSeller
    ? [
        {
          key: 'dashboard',
          icon: 'dashboard',
          label: 'Dashboard',
          onPress: () => goSeller('SellerDashboard'),
        },
        {
          key: 'seller-orders',
          icon: 'seller-orders',
          label: 'Order Management',
          onPress: () => goSeller('SellerOrders'),
        },
        {
          key: 'listing-management',
          icon: 'products',
          label: 'Listing Management',
          onPress: () => goSeller('SellerListingManagement'),
        },
        {
          key: 'seller-earnings',
          icon: 'seller-earnings',
          label: 'Earnings',
          onPress: () => goSeller('SellerEarnings', {}),
        },
        {
          key: 'membership',
          icon: 'membership',
          label: 'Seller plan status',
          onPress: () => sellerId && goSeller('SellerMembership', { sellerId }),
        },
        ...(IS_CREATOR_WALLET_AVAILABLE
          ? [
              {
                key: 'my-wallet',
                icon: 'my-wallet',
                label: 'My Wallet',
                onPress: () => sellerId && goSeller('SellerCreatorWallet', { sellerId }),
              } as AccountMenuItem,
            ]
          : []),
        {
          key: 'shipping',
          icon: 'shipping',
          label: 'Shipping',
          onPress: () => goSeller('SellerShippingConfig'),
        },
        {
          key: 'attributes',
          icon: 'attributes',
          label: 'Custom Attributes',
          onPress: () => goSeller('SellerAttributes'),
        },
        {
          key: 'coupons',
          icon: 'coupons',
          label: 'Coupon',
          onPress: () => goSeller('SellerCoupons'),
        },
        {
          key: 'offers',
          icon: 'offers',
          label: 'Offers',
          onPress: () => goSeller('SellerOffers'),
        },
        {
          key: 'reviews',
          icon: 'reviews',
          label: 'Reviews',
          onPress: () => goSeller('SellerReviews'),
        },
        {
          key: 'shop-settings',
          icon: 'shop-settings',
          label: 'Settings',
          onPress: () => goSeller('SellerShopSettings'),
        },
      ]
    : [];

  const adminItems: AccountMenuItem[] = [];

  if (isAdmin) {
    ADMIN_ACCOUNT_MENU_ITEMS.filter((item) => !item.requiresFullAccess || fullAccess).forEach((item) => {
      adminItems.push({
        key: `admin-${item.screen}`,
        icon: item.icon,
        label: item.label,
        onPress: () => navigateToAdminScreen(rootNavigation, item.screen),
      });
    });
  }

  const preferenceItems: AccountMenuItem[] = [
    {
      key: 'notifications',
      icon: 'notifications',
      label: 'Notifications',
      onPress: () => stackNavigation.navigate('NotificationPreferences'),
    },
    {
      key: 'help',
      icon: 'help',
      label: 'Help & Support',
      onPress: () => {
        void openSupportEmail();
      },
    },
    {
      key: 'privacy',
      icon: 'terms',
      label: 'Privacy Policy',
      onPress: () => stackNavigation.navigate('PrivacyPolicy'),
    },
    {
      key: 'buyer-terms',
      icon: 'terms',
      label: 'Buyer Terms',
      onPress: () => stackNavigation.navigate('TermsConditions', { audience: 'buyer' }),
    },
    // Your own terms; guests and admins get them all, like the website's footer.
    ...(['seller', 'affiliate'] as const)
      .filter((audience) => !isAuthenticated || isAdmin || role === audience)
      .map((audience): AccountMenuItem => ({
        key: `${audience}-terms`,
        icon: 'terms',
        label: audience === 'seller' ? 'Seller Terms' : 'Affiliate Terms',
        onPress: () => stackNavigation.navigate('TermsConditions', { audience }),
      })),
    {
      key: 'logout',
      icon: 'logout',
      label: 'Log Out',
      onPress: onLogout,
      destructive: true,
    },
  ];

  const renderMenuItems = (items: AccountMenuItem[]) =>
    items.map((item) => (
      <AccountMenuRow
        key={item.key}
        icon={item.icon}
        label={item.label}
        onPress={item.onPress}
        destructive={item.destructive}
      />
    ));

  if (!isAuthLoading && !isAuthenticated) {
    const guestItems = preferenceItems.filter((item) =>
      ['help', 'privacy', 'buyer-terms', 'seller-terms', 'affiliate-terms'].includes(item.key),
    );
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
        <View style={styles.menuList}>{renderMenuItems(guestItems)}</View>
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

      <View style={styles.menuList}>
        <View style={styles.section}>
          <AccountMenuSectionLabel title="Personal" />
          {renderMenuItems(personalItems)}
        </View>

        {sellerItems.length > 0 ? (
          <View style={styles.section}>
            {showSellerSetupCard ? (
              <AccountSellerSetupCard
                profile={profile}
                profileSetup={profile?.profileSetup}
                onContinueSetup={handleContinueSellerSetup}
              />
            ) : null}
            {membership ? (
              <AccountMembershipBanner
                tierName={membership.isOnTrial ? 'Seller onboarding' : membership.tierName}
                subtitle={`${formatCommissionPercent(membership.commissionPercent)} commission · ${formatSellerPlanStatusLabel(
                  membership,
                )}`}
                onPress={() => sellerId && goSeller('SellerMembership', { sellerId })}
              />
            ) : null}
            <AccountMenuSectionLabel title="Seller" />
            {renderMenuItems(sellerItems)}
          </View>
        ) : null}

        {adminItems.length > 0 ? (
          <View style={styles.section}>
            <AccountMenuSectionLabel title="Admin" />
            {renderMenuItems(adminItems)}
          </View>
        ) : null}

        <View style={styles.section}>
          <AccountMenuSectionLabel title="Preferences" />
          {renderMenuItems(preferenceItems)}
        </View>
      </View>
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
  menuList: {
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
  section: {
    gap: spacing.sm,
  },
});
