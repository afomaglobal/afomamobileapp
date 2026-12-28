import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MarketplaceChromeShell } from './src/app/navigation/marketplaceChrome';
import { AppErrorBoundary } from './src/app/providers/AppErrorBoundary';
import { AuthProvider } from './src/app/providers/AuthProvider';
import { CartProvider } from './src/app/providers/CartProvider';
import { PricingProvider } from './src/app/providers/PricingProvider';
import { StripeAppProvider } from './src/app/providers/StripeAppProvider';
import { preparePayPalAuthSession } from './src/features/checkout/utils/openPayPalAuthSession';
import { RootNavigator } from './src/app/navigation/RootNavigator';
import { prefetchCategoryTree } from './src/services/cache/categoryTreeCache';
import { PushNotificationBootstrap } from './src/services/push/PushNotificationBootstrap';
import { validateAppEnv } from './src/app/config/validateEnv';
import { AffiliateShareSheet } from './src/features/affiliate/components/AffiliateShareSheet';
import { LogOutGoodbye } from './src/features/auth/components/LogOutGoodbye';
import { useAffiliateLinks } from './src/features/affiliate/hooks/useAffiliateLinks';
import { reportError } from './src/services/monitoring/reportError';

export default function App() {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV ?? 'development';
  if (appEnv === 'development' || appEnv === 'preview' || appEnv === 'production') {
    const envIssues = validateAppEnv(undefined, appEnv);
    if (envIssues.length > 0) {
      const summary = envIssues.map((issue) => `${issue.field}: ${issue.message}`).join('; ');
      console.error(`${appEnv} environment misconfiguration:`, summary);
      reportError(new Error(`${appEnv} environment misconfiguration: ${summary}`), {
        source: 'validateAppEnv',
      });
    }
  }

  preparePayPalAuthSession();
  useAffiliateLinks();

  useEffect(() => {
    prefetchCategoryTree();
  }, []);

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <KeyboardProvider preload={false}>
          <StripeAppProvider>
            <AuthProvider>
              <PushNotificationBootstrap />
              <PricingProvider>
                <CartProvider>
                  <MarketplaceChromeShell>
                    <RootNavigator />
                  </MarketplaceChromeShell>
                  <AffiliateShareSheet />
                  <LogOutGoodbye />
                  <StatusBar style="dark" />
                </CartProvider>
              </PricingProvider>
            </AuthProvider>
          </StripeAppProvider>
        </KeyboardProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
