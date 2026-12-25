import { StyleSheet } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import { addressProblemsText } from '../utils/addressProblems';

/** Room for two lines, to take off the form's height while it shows. */
export const ADDRESS_PROBLEMS_HEIGHT = 48;

/** Above the Save button: which fields stopped it. */
export function AddressProblems({ errors }: { errors?: Partial<Record<string, string>> }) {
  const text = addressProblemsText(errors);
  if (!text) return null;
  return (
    <AppText variant="bodySmall" color="error" numberOfLines={2} accessibilityLiveRegion="polite" style={styles.text}>
      {text}
    </AppText>
  );
}

const styles = StyleSheet.create({
  text: {
    marginBottom: spacing.sm,
  },
});
