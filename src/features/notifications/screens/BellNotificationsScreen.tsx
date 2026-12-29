import { Alert, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '../../../components/ecommerce/ErrorState';
import { AppText } from '../../../components/ui/AppText';
import {
  marketplaceScrollProps,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { navigateToSellerScreen } from '../../../app/navigation/sellerNavigation';
import type { RootStackParamList, ShoppingStackParamList } from '../../../app/navigation/types';
import { colors, radius, spacing } from '../../../design-system';
import { useAuth } from '../../auth/hooks/useAuth';
import { resolveAuthUserId } from '../../auth/utils/resolveAuthUserId';
import { useRequireAuth } from '../../auth/hooks/useRequireAuth';
import { authReturnTo } from '../../auth/utils/authNavigation';
import { NotificationRow } from '../components/NotificationRow';
import { useBellNotifications } from '../hooks/useBellNotifications';
import { useNotificationOfferActions } from '../hooks/useNotificationOfferActions';
import type { BellNotification } from '../types';
import { isSellerAlert } from '../utils/notificationView';
import { openListings } from '../utils/openNewListings';

type Props = NativeStackScreenProps<ShoppingStackParamList, 'BellNotifications'>;

const RETURN_TO = authReturnTo.bellNotifications();

export function BellNotificationsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const onMarketplaceScroll = useMarketplaceScrollHandler();
  const { isAuthorized } = useRequireAuth(RETURN_TO);
  const { user } = useAuth();
  const userId = resolveAuthUserId(user);

  const {
    notifications,
    isRefreshing,
    error,
    refresh,
    markAsRead,
    markAllAsRead,
    removeNotification,
  } = useBellNotifications({
    userId: isAuthorized ? userId : undefined,
    enabled: isAuthorized,
  });

  const {
    addingNotificationId,
    actionError,
    addOfferToCart,
    clearActionError,
  } = useNotificationOfferActions({
    userId,
    navigation,
    markAsRead,
  });

  const open = useCallback(
    async (notification: BellNotification) => {
      const isNews = notification.type === 'new_products';
      if (isNews || !notification.isRead) {
        void markAsRead(notification._id, isNews);
      }
      if (isSellerAlert(notification)) {
        navigateToSellerScreen(rootNavigation, 'SellerOffers');
        return;
      }
      try {
        await openListings(navigation, notification);
      } catch {
        Alert.alert('Could Not Open This', 'It may no longer be available. Please try again.');
      }
    },
    [markAsRead, navigation, rootNavigation],
  );

  useFocusEffect(
    useCallback(() => {
      if (isAuthorized) {
        void refresh();
      }
    }, [isAuthorized, refresh]),
  );

  if (!isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  const sections = [
    { title: 'New', data: notifications.filter((notification) => !notification.isRead) },
    { title: 'Earlier', data: notifications.filter((notification) => notification.isRead) },
  ].filter((section) => section.data.length > 0);

  return (
    <SectionList
      style={styles.screen}
      contentContainerStyle={[sections.length === 0 && styles.emptyContent, { paddingBottom: insets.bottom + spacing.xxl }]}
      sections={sections}
      keyExtractor={(item) => item._id}
      stickySectionHeadersEnabled={false}
      onScroll={onMarketplaceScroll}
      {...marketplaceScrollProps}
      refreshing={isRefreshing && notifications.length > 0}
      onRefresh={() => void refresh()}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <AppText variant="bodySmall" color="textSecondary" style={styles.bold} accessibilityRole="header">
            {section.title}
          </AppText>
          {section.title === 'New' ? (
            <Pressable accessibilityRole="button" onPress={() => void markAllAsRead()} hitSlop={spacing.md}>
              <AppText variant="bodySmall" color="textLink" style={styles.bold}>
                Mark All as Read
              </AppText>
            </Pressable>
          ) : null}
        </View>
      )}
      ListEmptyComponent={
        !isRefreshing && !error ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="notifications" size={26} color={colors.primary} />
            </View>
            <AppText variant="h3">No notifications yet</AppText>
            <AppText variant="bodySmall" color="textSecondary" style={styles.emptyCopy}>
              Offers and news from shops you follow show up here.
            </AppText>
          </View>
        ) : null
      }
      renderItem={({ item }) => (
        <NotificationRow
          notification={item}
          isBusy={addingNotificationId === item._id}
          onOpen={(notification) => void open(notification)}
          onTakeOffer={(notification) => void addOfferToCart(notification)}
          onDelete={(notificationId) => void removeNotification(notificationId)}
        />
      )}
      ListFooterComponent={
        error || actionError ? (
          <ErrorState
            message={actionError ?? error ?? 'Something went wrong'}
            onAction={() => {
              clearActionError();
              void refresh();
            }}
            style={styles.error}
          />
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  emptyContent: { flexGrow: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.lg,
  },
  bold: { fontWeight: '600' },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    marginBottom: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  emptyCopy: { textAlign: 'center' },
  error: { margin: spacing.lg },
});
