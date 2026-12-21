import type { ReactNode } from 'react';

import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { MessageIcon } from '../../../components/ui/MessageIcon';

import { ShareIcon } from '../../../components/ui/ShareIcon';

import { colors, layout, shadows, spacing } from '../../../design-system';

import type { PdpTheme } from '../../../design-system/pdpTheme';

import { useWishlist } from '../../wishlist/useWishlist';



export interface ProductGalleryHeroChromeProps {

  theme: PdpTheme;

  onBackPress: () => void;

  onSharePress?: () => void;

  onMessagePress?: () => void;

  /** Shows a heart that saves this product to the wishlist. */
  wishlistProductId?: string;

  /** When the gallery already applies safe-area padding, pass a small offset only. */
  overlayTop?: number;

}



function OverlayIconButton({
  theme,
  onPress,
  accessibilityLabel,
  children,
  wide = false,
}: {
  theme: PdpTheme;
  onPress: () => void;
  accessibilityLabel: string;
  children: ReactNode;
  /** Pill that fits an icon and a word (Back) instead of a circle. */
  wide?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        wide && styles.pillButton,
        {
          backgroundColor: theme.floatingButtonBg,
          borderColor: theme.floatingButtonBorder,
        },
        shadows.floating,
        pressed && styles.pressed,
      ]}
    >
      {children}
    </Pressable>
  );
}



export function ProductGalleryHeroChrome({

  theme,

  onBackPress,

  onSharePress,

  onMessagePress,

  wishlistProductId,

  overlayTop,

}: ProductGalleryHeroChromeProps) {

  const insets = useSafeAreaInsets();

  const iconColor = theme.textPrimary;

  const { isSaved, toggle } = useWishlist();

  const saved = isSaved(wishlistProductId);

  const top = overlayTop ?? insets.top + spacing.xs;



  return (

    <View pointerEvents="box-none" style={[styles.topRow, { top }]}>

      <OverlayIconButton theme={theme} onPress={onBackPress} accessibilityLabel="Go back" wide>
        <Ionicons name="chevron-back" size={20} color={iconColor} />
        <AppText variant="bodyMedium" style={[styles.backLabel, { color: iconColor }]}>
          Back
        </AppText>
      </OverlayIconButton>

      <View style={styles.topActions}>
        {wishlistProductId ? (
          <OverlayIconButton
            theme={theme}
            onPress={() => void toggle(wishlistProductId)}
            accessibilityLabel={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={20}
              color={saved ? colors.error : iconColor}
            />
          </OverlayIconButton>
        ) : null}
        {onMessagePress ? (
          <OverlayIconButton theme={theme} onPress={onMessagePress} accessibilityLabel="Message seller">
            <MessageIcon color={iconColor} size={18} />
          </OverlayIconButton>
        ) : null}
        {onSharePress ? (
          <OverlayIconButton theme={theme} onPress={onSharePress} accessibilityLabel="Share product">
            <ShareIcon color={iconColor} size={18} />
          </OverlayIconButton>
        ) : null}

      </View>

    </View>

  );

}



const styles = StyleSheet.create({

  topRow: {

    position: 'absolute',

    left: spacing.md,

    right: spacing.md,

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'space-between',

    zIndex: 20,

  },

  topActions: {

    flexDirection: 'row',

    alignItems: 'center',

    gap: spacing.xs,

  },

  iconButton: {
    width: layout.minTouchTarget - 4,
    height: layout.minTouchTarget - 4,
    borderRadius: (layout.minTouchTarget - 4) / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pillButton: {
    width: 'auto',
    flexDirection: 'row',
    gap: 2,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
  },

  backLabel: {
    fontWeight: '600',
  },

  pressed: {

    opacity: 0.88,

  },

});


