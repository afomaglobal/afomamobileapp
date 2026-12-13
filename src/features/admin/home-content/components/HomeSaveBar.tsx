import { StyleSheet, View } from 'react-native';

import { AppButton } from '../../../../components/ui/AppButton';
import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';

export interface HomeSaveBarProps {
  status: string;
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

/** "Discard" and "Save changes", with what will be live and whether anything is unsaved. */
export function HomeSaveBar({ status, dirty, saving, onDiscard, onSave }: HomeSaveBarProps) {
  return (
    <View style={styles.bar}>
      <AppText variant="bodySmall" color="textSecondary">
        {status}
        {dirty ? <AppText variant="bodySmall" color="warningText"> · unsaved changes</AppText> : null}
      </AppText>
      <View style={styles.buttons}>
        <AppButton label="Discard" variant="ghost" onPress={onDiscard} disabled={!dirty || saving} />
        <AppButton
          label={saving ? 'Saving…' : 'Save changes'}
          onPress={onSave}
          loading={saving}
          disabled={!dirty || saving}
          style={styles.save}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  save: {
    flex: 1,
  },
});
