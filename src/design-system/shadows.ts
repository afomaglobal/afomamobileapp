import { Platform, type ViewStyle } from 'react-native';

import { colors } from './colors';

function createElevation(
  opacity: number,
  radius: number,
  height: number,
  elevation: number,
): ViewStyle {
  return Platform.select({
    ios: {
      shadowColor: colors.textPrimary,
      shadowOffset: { width: 0, height },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: {
      elevation,
    },
    default: {},
  }) as ViewStyle;
}

/** Subtle card elevation — product tiles, category cards. */
export const shadows = {
  card: createElevation(0.06, 10, 2, 2),
  floating: createElevation(0.1, 16, 4, 6),
  modal: createElevation(0.14, 24, 8, 10),
} as const;

/** The text box being typed in: a stronger outline (without moving anything) and a soft glow, as on the website. */
export const fieldFocus: ViewStyle = {
  borderColor: colors.primary,
  boxShadow: `inset 0 0 0 1px ${colors.primary}, 0 0 0 3px ${colors.fieldGlow}`,
};

export type ShadowToken = keyof typeof shadows;
