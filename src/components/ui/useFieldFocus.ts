import { useState } from 'react';
import type { TextInputProps } from 'react-native';

/** Whether a text box is being typed in, so it can show it. Spread `focusProps` on the TextInput. */
export function useFieldFocus(onFocus?: TextInputProps['onFocus'], onBlur?: TextInputProps['onBlur']) {
  const [focused, setFocused] = useState(false);
  const focusProps: Pick<TextInputProps, 'onFocus' | 'onBlur'> = {
    onFocus: (event) => {
      setFocused(true);
      onFocus?.(event);
    },
    onBlur: (event) => {
      setFocused(false);
      onBlur?.(event);
    },
  };
  return { focused, focusProps };
}
