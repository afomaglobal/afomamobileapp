import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { colors } from '../../../design-system';

/**
 * Registered in place of the seller and admin digital product forms: digital products aren't
 * offered in the app, so an old link to those routes just closes again without showing anything.
 */
export function DigitalProductUnavailableScreen() {
  const navigation = useNavigation();

  useEffect(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [navigation]);

  return <View style={styles.screen} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
