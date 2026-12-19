import { Pressable, StyleSheet, View } from 'react-native';

import { ChevronForwardIcon } from '../../../components/ui/ChevronForwardIcon';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import { AccountMenuIcon } from './AccountMenuIcon';

export interface AccountMembershipBannerProps {
  tierName?: string;
  subtitle?: string;
  onPress?: () => void;
}

export function AccountMembershipBanner({
  tierName = 'Gold member',
  subtitle = '240 points to next tier',
  onPress,
}: AccountMembershipBannerProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.banner, pressed && onPress && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <AccountMenuIcon name="membership" color={colors.primary} size={20} />
      </View>
      <View style={styles.textBlock}>
        <AppText variant="label" style={styles.title}>
          {tierName}
        </AppText>
        <AppText variant="bodySmall" style={styles.subtitle}>
          {subtitle}
        </AppText>
      </View>
      {onPress ? <ChevronForwardIcon color={colors.primary} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.large,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  pressed: {
    opacity: 0.92,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.primary,
  },
  subtitle: {
    color: colors.primary,
  },
});
