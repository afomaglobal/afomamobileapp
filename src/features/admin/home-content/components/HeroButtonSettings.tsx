import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import {
  HERO_BUTTON_COLORS,
  HOME_TEXT_LIMITS,
  type HeroSlideButton,
  type HeroSlideProblem,
} from '../utils/homeMediaSpecs';
import { HomeTextField } from './HomeTextField';

export interface HeroButtonSettingsProps {
  button: HeroSlideButton;
  problems: HeroSlideProblem[];
  onChange: (button: HeroSlideButton) => void;
  disabled?: boolean;
}

/**
 * The button on a slide's picture: an on/off switch, its text, where it goes and its colour. The
 * fields stay in place (greyed out while off), as on the website's editor.
 */
export function HeroButtonSettings({ button, problems, onChange, disabled = false }: HeroButtonSettingsProps) {
  const set = (patch: Partial<HeroSlideButton>) => onChange({ ...button, ...patch });
  const off = !button.enabled || disabled;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="label">Button on the picture</AppText>
          <AppText variant="caption" color="textMuted">
            Shown on phones and computers, bottom-left of the picture.
          </AppText>
        </View>
        <Switch
          value={button.enabled}
          onValueChange={(v) => set({ enabled: v })}
          disabled={disabled}
          trackColor={{ true: colors.primary, false: colors.disabledBg }}
          accessibilityLabel="Show a button on this slide"
        />
      </View>

      <View style={[styles.fields, !button.enabled && styles.faded]}>
        <HomeTextField
          label="Button text"
          value={button.label}
          max={HOME_TEXT_LIMITS.buttonLabel}
          placeholder="e.g. Shop the sale"
          invalid={problems.includes('buttonLabel')}
          hint={problems.includes('buttonLabel') ? 'Add the button text.' : null}
          onChange={(v) => set({ label: v })}
          disabled={off}
        />
        <HomeTextField
          label="Where it goes"
          value={button.href}
          max={HOME_TEXT_LIMITS.href}
          placeholder="/category/dresses or https://…"
          autoCapitalize="none"
          invalid={problems.includes('buttonHref')}
          hint={
            problems.includes('buttonHref')
              ? 'Use a page on AFOMA starting with /, or a full address starting with https://.'
              : 'A page on AFOMA (starts with /) opens in the same tab; another website opens in a new tab.'
          }
          onChange={(v) => set({ href: v.trim() })}
          disabled={off}
        />
        <View style={styles.colorBlock}>
          <AppText variant="label">Button colour</AppText>
          <View style={styles.options} accessibilityRole="radiogroup">
            {HERO_BUTTON_COLORS.map((c) => {
              const checked = button.color === c.key;
              return (
                <Pressable
                  key={c.key}
                  accessibilityRole="radio"
                  accessibilityLabel={c.label}
                  accessibilityState={{ checked, disabled: off }}
                  disabled={off}
                  onPress={() => set({ color: c.key })}
                  style={({ pressed }) => [styles.option, checked && styles.optionChecked, pressed && styles.pressed]}
                >
                  <View style={[styles.swatch, { backgroundColor: c.background }]}>
                    {checked ? <Ionicons name="checkmark" size={12} color={c.text} /> : null}
                  </View>
                  <AppText variant="bodySmall" color={checked ? 'textPrimary' : 'textSecondary'}>
                    {c.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  fields: {
    gap: spacing.md,
  },
  faded: {
    opacity: 0.6,
  },
  colorBlock: {
    gap: spacing.xs,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
  },
  optionChecked: {
    borderColor: colors.textPrimary,
    borderWidth: 2,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  swatch: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
});
