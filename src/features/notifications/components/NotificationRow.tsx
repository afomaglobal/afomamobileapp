import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { BellNotification } from '../types';
import { notificationView, shortAge, type NotificationKind } from '../utils/notificationView';

const ICONS: Record<NotificationKind, keyof typeof Ionicons.glyphMap> = {
  offer: 'pricetag',
  shop: 'storefront',
  wishlist: 'heart',
  cart: 'cart',
};
const DELETE_WIDTH = 88;

interface NotificationRowProps {
  notification: BellNotification;
  isBusy?: boolean;
  onOpen: (notification: BellNotification) => void;
  /** Add to Cart, on an offer. */
  onTakeOffer: (notification: BellNotification) => void;
  onDelete: (notificationId: string) => void;
}

/** Pressing it opens what it is about. Swiping left shows Delete; so does a long press. */
export function NotificationRow({ notification, isBusy = false, onOpen, onTakeOffer, onDelete }: NotificationRowProps) {
  const { width } = useWindowDimensions();
  const { kind, title, detail, action } = notificationView(notification);
  const unread = !notification.isRead;
  const remove = () => onDelete(notification._id);
  const askToDelete = () =>
    Alert.alert('Delete This Notification?', title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);

  return (
    <ScrollView
      horizontal
      bounces={false}
      overScrollMode="never"
      showsHorizontalScrollIndicator={false}
      snapToOffsets={[0, DELETE_WIDTH]}
      decelerationRate="fast"
      keyboardShouldPersistTaps="handled"
      style={styles.swipe}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[unread ? 'Unread' : '', title, detail, action].filter(Boolean).join('. ')}
        accessibilityActions={[
          { name: 'delete', label: 'Delete' },
          ...(kind === 'offer' && action ? [{ name: 'offer', label: action }] : []),
        ]}
        onAccessibilityAction={({ nativeEvent }) => (nativeEvent.actionName === 'delete' ? remove() : onTakeOffer(notification))}
        onPress={() => onOpen(notification)}
        onLongPress={askToDelete}
        style={({ pressed }) => [styles.row, { width }, unread && styles.unread, pressed && styles.pressed]}
      >
        <Picture uri={notification.product?.image?.trim()} icon={ICONS[kind]} />
        <View style={styles.text}>
          <AppText variant="bodyMedium" numberOfLines={2} style={[styles.title, unread && styles.titleUnread]}>
            {title}
          </AppText>
          {detail ? (
            <AppText variant="bodySmall" color="textSecondary" numberOfLines={2}>
              {detail}
            </AppText>
          ) : null}
          {kind === 'offer' && action ? (
            <Pressable
              accessibilityRole="button"
              disabled={isBusy}
              onPress={() => onTakeOffer(notification)}
              hitSlop={{ top: spacing.sm, bottom: spacing.md, left: spacing.md, right: spacing.xxl }}
              style={styles.action}
            >
              {isBusy ? <ActivityIndicator size="small" color={colors.primary} /> : <AppText variant="bodySmall" style={styles.link}>{action}</AppText>}
            </Pressable>
          ) : action ? (
            <AppText variant="bodySmall" style={[styles.link, styles.action]}>
              {action}
            </AppText>
          ) : null}
        </View>
        <View style={styles.side}>
          <AppText variant="caption" color="textSecondary">
            {shortAge(notification.createdAt)}
          </AppText>
          {unread ? <View style={styles.dot} /> : null}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete: ${title}`} onPress={remove} style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]}>
        <Ionicons name="trash-outline" size={20} color={colors.textInverse} />
        <AppText variant="caption" color="textInverse" style={styles.deleteText}>
          Delete
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

function Picture({ uri, icon }: { uri?: string; icon: keyof typeof Ionicons.glyphMap }) {
  const [broken, setBroken] = useState(false);
  if (!uri || broken) {
    return (
      <View style={[styles.picture, styles.noPicture]}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
    );
  }
  return (
    <View style={styles.picture}>
      <Image source={{ uri }} style={styles.image} resizeMode="cover" onError={() => setBroken(true)} />
      <View style={styles.badge}>
        <Ionicons name={icon} size={11} color={colors.textInverse} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  swipe: { borderTopWidth: 1, borderTopColor: colors.border },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
  },
  unread: { backgroundColor: colors.surface },
  pressed: { opacity: 0.8 },
  picture: { width: 48, height: 48 },
  noPicture: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.medium, backgroundColor: colors.primarySoft },
  image: { width: 48, height: 48, borderRadius: radius.medium, backgroundColor: colors.surfaceSecondary },
  badge: {
    position: 'absolute',
    right: -5,
    bottom: -5,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  text: { flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontWeight: '400' },
  titleUnread: { fontWeight: '600' },
  action: { alignSelf: 'flex-start', marginTop: spacing.xs },
  link: { color: colors.textLink, fontWeight: '600' },
  side: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  delete: { width: DELETE_WIDTH, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.error },
  deletePressed: { opacity: 0.85 },
  deleteText: { fontWeight: '600' },
});
