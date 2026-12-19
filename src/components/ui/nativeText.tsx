import type { Ref } from 'react';
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { fontFamily } from '../../design-system';

/**
 * Plain `Text` and `TextInput` in the app's font (Inter).
 * Use these, or AppText / AppInput, instead of the ones from 'react-native', which show the phone's own font.
 */
export function Text({ style, ...props }: TextProps & { ref?: Ref<NativeText> }) {
  return <NativeText {...props} style={[styles.font, style]} />;
}

export type TextInput = NativeTextInput;

export function TextInput({ style, ...props }: TextInputProps & { ref?: Ref<NativeTextInput> }) {
  return <NativeTextInput {...props} style={[styles.font, style]} />;
}

const styles = StyleSheet.create({
  font: { fontFamily: fontFamily.sans },
});
