import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '../../components/ui/AppButton';
import { AppText } from '../../components/ui/AppText';
import { colors, screenPaddingHorizontal, spacing } from '../../design-system';
import { reportError } from '../../services/monitoring/reportError';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  /** Bumped on "Try again" so the app tree mounts fresh. */
  resetKey: number;
}

/**
 * Catches errors thrown while drawing a screen so users see a way back instead of a blank
 * screen or a crash. The error is still reported to Sentry.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError(error, {
      source: 'AppErrorBoundary',
      componentStack: (info.componentStack ?? '').slice(0, 500),
    });
  }

  private handleRetry = () => {
    this.setState((current) => ({ hasError: false, resetKey: current.resetKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.screen}>
          <View style={styles.content} accessibilityRole="alert">
            <AppText variant="h2" style={styles.title}>
              Something went wrong
            </AppText>
            <AppText variant="body" color="textSecondary" style={styles.message}>
              Sorry, this screen couldn&apos;t be shown. Tap below to go back to the app.
            </AppText>
            <AppButton label="Try again" onPress={this.handleRetry} fullWidth />
          </View>
        </SafeAreaView>
      );
    }

    return <Fragment key={this.state.resetKey}>{this.props.children}</Fragment>;
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: screenPaddingHorizontal,
    gap: spacing.md,
  },
  title: {
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});
