import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import { colors } from '../../design-system';
import { Text } from '../ui/nativeText';

interface PlaceholderAction {
  label: string;
  onPress: () => void;
}

interface PlaceholderScreenProps {
  title: string;
  subtitle?: string;
  params?: Record<string, string | undefined>;
  actions?: PlaceholderAction[];
  footer?: ReactNode;
}

export function PlaceholderScreen({
  title,
  subtitle,
  params,
  actions = [],
  footer,
}: PlaceholderScreenProps) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {params && Object.keys(params).length > 0 ? (
        <View style={styles.paramsBox}>
          <Text style={styles.paramsTitle}>Route params</Text>
          {Object.entries(params).map(([key, value]) => (
            <Text key={key} style={styles.paramLine}>
              {key}: {value ?? '—'}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        {actions.map((action) => (
          <Pressable key={action.label} style={styles.button} onPress={action.onPress}>
            <Text style={styles.buttonText}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: 20,
    lineHeight: 22,
  },
  paramsBox: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paramsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  paramLine: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  actions: {
    gap: 12,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.surfaceWhite,
    fontSize: 16,
    fontWeight: '600',
  },
});
