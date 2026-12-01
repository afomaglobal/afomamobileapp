import { StyleSheet, View, type TextStyle } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { formatPlainMultilineText } from '../utils/formatPlainMultilineText';

export interface ShopStoreDescriptionProps {
  text: string;
  textStyle?: TextStyle;
}

export function ShopStoreDescription({ text, textStyle }: ShopStoreDescriptionProps) {
  const normalized = formatPlainMultilineText(text);
  if (!normalized) return null;

  const paragraphs = normalized.split(/\n\n+/).filter(Boolean);

  return (
    <View style={styles.container}>
      {paragraphs.map((paragraph, index) => (
        <AppText
          key={`shop-desc-${index}`}
          variant="bodySmall"
          color="textSecondary"
          style={[styles.paragraph, textStyle]}
        >
          {paragraph}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  paragraph: {
    lineHeight: 20,
  },
});