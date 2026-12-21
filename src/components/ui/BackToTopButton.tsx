import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { colors, layout, spacing } from '../../design-system';
import { AppText } from './AppText';

export interface BackToTopButtonProps {
  onPress: () => void;
}

/** "^ Back to Top" at the end of a long list (same wording as the website). */
export function BackToTopButton({ onPress }: BackToTopButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to top"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name="chevron-up" size={18} color={colors.primary} />
      <AppText variant="bodyMedium" style={styles.label}>
        Back to Top
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'center',
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  label: {
    color: colors.primary,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
