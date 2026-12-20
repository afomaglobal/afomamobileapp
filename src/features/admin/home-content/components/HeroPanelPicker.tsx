import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../../design-system';
import {
  DEFAULT_CUSTOM_PANEL,
  HERO_PANELS,
  MIN_PANEL_CONTRAST,
  contrastWithWhite,
  isHexColor,
} from '../utils/homeMediaSpecs';
import { TextInput } from '../../../../components/ui/nativeText';

export interface HeroPanelPickerProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function Swatch({ hex, checked }: { hex: string; checked: boolean }) {
  return (
    <View style={[styles.swatch, { backgroundColor: hex }]}>
      {checked ? <Ionicons name="checkmark" size={12} color={colors.surfaceWhite} /> : null}
    </View>
  );
}

/** Text background: three presets or a custom colour, checked for contrast with the white text. */
export function HeroPanelPicker({ value, onChange, disabled = false }: HeroPanelPickerProps) {
  const isCustom = isHexColor(value);
  // Remembers the custom colour while a preset is picked, so switching back restores it.
  const [customHex, setCustomHex] = useState(isCustom ? value.toUpperCase() : DEFAULT_CUSTOM_PANEL);
  const [draft, setDraft] = useState(customHex);

  useEffect(() => {
    if (isHexColor(value)) {
      setCustomHex(value.toUpperCase());
      setDraft(value.toUpperCase());
    }
  }, [value]);

  const ratio = isCustom ? contrastWithWhite(value) : null;
  const readable = ratio == null || ratio >= MIN_PANEL_CONTRAST;

  const option = (key: string, label: string, hex: string, checked: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.option, checked && styles.optionChecked]}
    >
      <Swatch hex={hex} checked={checked} />
      <AppText variant="bodySmall" color={checked ? 'textPrimary' : 'textSecondary'}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <AppText variant="label">Text background</AppText>
      <View style={styles.options} accessibilityRole="radiogroup">
        {HERO_PANELS.map((p) => option(p.key, p.label, p.hex, value === p.key, () => onChange(p.key)))}
        {option('custom', 'Custom', customHex, isCustom, () => onChange(customHex))}
      </View>
      {isCustom ? (
        <View style={styles.customRow}>
          <TextInput
            value={draft}
            onChangeText={(text) => {
              let v = text.trim().toUpperCase();
              if (v && !v.startsWith('#')) v = `#${v}`;
              setDraft(v);
              if (isHexColor(v)) onChange(v);
            }}
            onBlur={() => setDraft(customHex)}
            maxLength={7}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!disabled}
            accessibilityLabel="Colour code"
            placeholder="#RRGGBB"
            style={[styles.hexInput, (!readable || !isHexColor(draft)) && styles.hexInvalid]}
          />
          <AppText variant="caption" color={readable ? 'textMuted' : 'error'} style={styles.hint}>
            {readable
              ? `White text is easy to read on this colour (contrast ${ratio?.toFixed(1)}:1).`
              : `Too light for the white text (contrast ${ratio?.toFixed(1)}:1, needs ${MIN_PANEL_CONTRAST}:1). Pick a darker colour.`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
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
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceMuted,
  },
  optionChecked: {
    borderColor: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  swatch: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRow: {
    gap: spacing.xs,
  },
  hexInput: {
    width: 120,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.borderForm,
    backgroundColor: colors.inputBackground,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  hexInvalid: {
    borderColor: colors.error,
  },
  hint: {
    flexShrink: 1,
  },
});
