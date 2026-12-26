import { useEffect, useRef } from 'react';
import type { ComponentProps } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useReducedMotion } from 'react-native-reanimated';

import { CartBadge } from '../../components/ecommerce';
import { subscribeCartBadgeBump } from '../../features/cart/utils/cartFeedback';

export type TabIconName = 'home' | 'browse' | 'search' | 'cart' | 'account' | 'shop';

const TAB_ICON_NAMES: Record<
  TabIconName,
  { outline: ComponentProps<typeof Ionicons>['name']; filled: ComponentProps<typeof Ionicons>['name'] }
> = {
  home: { outline: 'home-outline', filled: 'home' },
  browse: { outline: 'grid-outline', filled: 'grid' },
  search: { outline: 'search-outline', filled: 'search' },
  cart: { outline: 'cart-outline', filled: 'cart' },
  account: { outline: 'person-outline', filled: 'person' },
  shop: { outline: 'storefront-outline', filled: 'storefront' },
};

/** What each icon does once when its tab opens: one way, the other way, and back. */
const TAB_MOVES: Record<TabIconName, { rotate?: number; lift?: number; slide?: number }> = {
  home: { lift: -5 },
  browse: { rotate: 14 },
  search: { rotate: -18 },
  cart: { slide: 5, rotate: 8 },
  account: { lift: -3, rotate: 8 },
  shop: { lift: -4 },
};

const ICON_SIZE = 26;
const ICON_BOX = 32;

interface TabBarIconProps {
  name: TabIconName;
  color: string;
  focused: boolean;
  badgeCount?: number;
}

export function TabBarIcon({ name, color, focused, badgeCount = 0 }: TabBarIconProps) {
  const bumpScale = useRef(new Animated.Value(1)).current;

  const runBump = () => {
    Animated.sequence([
      Animated.spring(bumpScale, {
        toValue: 1.28,
        friction: 4,
        tension: 220,
        useNativeDriver: true,
      }),
      Animated.spring(bumpScale, {
        toValue: 1,
        friction: 6,
        tension: 180,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    return subscribeCartBadgeBump(runBump);
  }, [bumpScale]);

  const still = useReducedMotion();
  const move = useRef(new Animated.Value(0)).current;
  const wasFocused = useRef(focused);
  useEffect(() => {
    const opened = focused && !wasFocused.current;
    wasFocused.current = focused;
    if (!opened || still) {
      return;
    }
    move.setValue(0);
    Animated.timing(move, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [focused, move, still]);

  const { rotate = 0, lift = 0, slide = 0 } = TAB_MOVES[name];
  const swing = (amount: number) =>
    move.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, amount, -amount * 0.4, 0] });
  const movement = {
    transform: [
      { translateX: swing(slide) },
      { translateY: swing(lift) },
      { rotate: move.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: ['0deg', `${rotate}deg`, `${-rotate * 0.5}deg`, '0deg'] }) },
    ],
  };

  const iconName = focused ? TAB_ICON_NAMES[name].filled : TAB_ICON_NAMES[name].outline;
  const iconSize = name === 'cart' ? 28 : ICON_SIZE;

  const icon = (
    <Animated.View style={[styles.iconBox, movement]}>
      <Ionicons name={iconName} size={iconSize} color={color} />
    </Animated.View>
  );

  if (name === 'cart') {
    return (
      <Animated.View style={[styles.iconBox, { transform: [{ scale: bumpScale }] }]}>
        <CartBadge count={badgeCount} style={styles.badgeHost}>
          <Animated.View style={movement}>
            <Ionicons name={iconName} size={iconSize} color={color} />
          </Animated.View>
        </CartBadge>
      </Animated.View>
    );
  }

  return icon;
}

const styles = StyleSheet.create({
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeHost: {
    width: ICON_BOX,
    height: ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
