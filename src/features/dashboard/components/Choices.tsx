import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { colors, radius } from '../../../design-system';

/** A row of buttons of which one is on. */
export function Choices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            // Four words need the room each has, not a quarter.
            style={[styles.choice, options.length > 3 ? styles.byWord : styles.equal, on && styles.on]}
          >
            <AppText
              variant="label"
              color={on ? 'textInverse' : 'textSecondary'}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: 3, borderRadius: radius.medium, backgroundColor: colors.background },
  choice: { minHeight: 40, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  equal: { flex: 1 },
  byWord: { flexGrow: 1, flexShrink: 1 },
  on: { backgroundColor: colors.primary },
});
