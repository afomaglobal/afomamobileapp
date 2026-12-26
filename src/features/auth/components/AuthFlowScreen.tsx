import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { HeaderBackButton } from '../../../components/ui/HeaderBackButton';
import {
  marketplaceScrollProps,
  useMarketplaceFooterContentInset,
  useMarketplaceScrollHandler,
} from '../../../app/navigation/marketplaceChrome';
import { colors, spacing } from '../../../design-system';

export interface AuthFlowScreenProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** When false, rely on the stack header back button (seller flows). Default true for auth. */
  showBackButton?: boolean;
  backAccessibilityLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Over the whole screen, such as the bag while an account is made. */
  overlay?: ReactNode;
}

export function AuthFlowScreen({
  title,
  subtitle,
  onBack,
  showBackButton = true,
  backAccessibilityLabel = 'Go back',
  children,
  footer,
  overlay,
}: AuthFlowScreenProps) {
  const insets = useSafeAreaInsets();
  const footerInset = useMarketplaceFooterContentInset();
  const onMarketplaceScroll = useMarketplaceScrollHandler();

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: showBackButton ? insets.top + spacing.lg : spacing.lg,
              paddingBottom: footerInset + spacing.lg,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onScroll={onMarketplaceScroll}
          {...marketplaceScrollProps}
        >
          {showBackButton ? (
            <View style={styles.topBar}>
              <HeaderBackButton onPress={onBack} accessibilityLabel={backAccessibilityLabel} />
            </View>
          ) : null}

          <AppText variant="h1" style={styles.title}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color="textSecondary" style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}

          <View style={styles.body}>{children}</View>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
  },
  topBar: {
    marginBottom: spacing.lg,
  },
  title: {
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  subtitle: {
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  body: {
    gap: spacing.md,
  },
  footer: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
});
