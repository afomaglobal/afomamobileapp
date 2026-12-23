import { Ionicons } from '@expo/vector-icons';
import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useMarketplaceFooterContentInset } from '../../../app/navigation/marketplaceChrome';
import {
  navigateToCategoryTab,
  navigateToHomeTab,
  navigateToSearch,
} from '../../../app/navigation/shoppingNavigation';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { BackSearchHeader } from '../../../components/ui/BackSearchHeader';
import { colors, spacing } from '../../../design-system';
import type { Product } from '../../../services/types/product';
import { useNewArrivalProducts } from '../../home/hooks/useNewArrivalProducts';
import { navigateToCatalogListing } from '../../services/utils/serviceDetailNavigation';
import { PAGE_PROBLEMS, type PageProblemKind } from '../utils/pageProblem';
import { SuggestedProductsSection } from './SuggestedProductsSection';

const PRODUCT_COUNT = 6;

interface PageProblemProps {
  kind: PageProblemKind;
  navigation: NavigationProp<ParamListBase>;
  onRetry: () => void;
}

/** Shown instead of a product, service or shop that is gone or couldn't load. */
export function PageProblem({ kind, navigation, onRetry }: PageProblemProps) {
  const footerInset = useMarketplaceFooterContentInset();
  const { products } = useNewArrivalProducts(PRODUCT_COUNT);
  const { heading, message, note } = PAGE_PROBLEMS[kind];

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigateToHomeTab(navigation);
    }
  };

  return (
    <View style={styles.screen}>
      <BackSearchHeader onBackPress={handleBack} onSearchPress={() => navigateToSearch(navigation)} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: footerInset + spacing.lg }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.message}>
          <Ionicons name={kind === 'temporary' ? 'build-outline' : 'compass-outline'} size={52} color={colors.primary} />
          <AppText variant="h2" color="textPrimary" style={styles.centered} accessibilityRole="header">
            {heading}
          </AppText>
          <AppText variant="body" color="textPrimary" style={styles.centered}>
            {message}
          </AppText>
          <AppText variant="bodySmall" color="textSecondary" style={styles.centered}>
            {note}
          </AppText>
          <View style={styles.actions}>
            {kind === 'temporary' ? (
              <AppButton label="Try Again" size="lg" fullWidth onPress={onRetry} />
            ) : (
              <AppButton
                label="Continue Shopping"
                size="lg"
                fullWidth
                onPress={() => navigateToCategoryTab(navigation)}
              />
            )}
            <AppButton
              label="Go to Homepage"
              variant="outline"
              size="lg"
              fullWidth
              onPress={() => navigateToHomeTab(navigation)}
            />
          </View>
        </View>

        <SuggestedProductsSection
          title="There's more to explore!"
          products={products}
          onProductPress={(item: Product) => navigateToCatalogListing(navigation, item)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  message: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  centered: {
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
